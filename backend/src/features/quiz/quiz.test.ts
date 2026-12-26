import { describe, expect, it } from "vitest";
import type {
  JudgeResult,
  QuizState,
  WrongRule,
} from "../../../../shared/quiz";
import {
  addPlayer,
  buzz,
  initialQuizState,
  operate,
  parseQuizMessage,
  removePlayer,
  startAsking,
} from "./quiz";

const start = ["a", "b", "c"].reduce(addPlayer, initialQuizState);

function withSettings(wrongRule: WrongRule, wrongPoints = 0): QuizState {
  const settings = { wrongRule, correctPoints: 2, wrongPoints };
  return operate(start, { type: "settings", settings });
}

const press = (quiz: QuizState, id: string) => buzz(quiz, id, quiz.turn);
const judge = (quiz: QuizState, result: JudgeResult) =>
  operate(quiz, { type: "judge", turn: quiz.turn, result });
const undo = (quiz: QuizState) =>
  operate(quiz, { type: "undo", turn: quiz.turn });

describe("buzz", () => {
  it("最初に押した人だけに解答権を渡す", () => {
    const quiz = press(start, "a");
    expect(quiz.answererId).toBe("a");
    expect(press(quiz, "b")).toBe(quiz);
  });

  it("判定の前の「押した」が遅れて届いても無視する", () => {
    const quiz = judge(press(start, "a"), "wrong");
    expect(quiz.round).toBe(start.round);
    expect(buzz(quiz, "b", start.turn)).toBe(quiz);
  });
});

describe("判定", () => {
  it("○なら点を加えて、次の問題へ進む", () => {
    const quiz = judge(press(withSettings("none"), "a"), "correct");
    expect(quiz).toMatchObject({ round: 2, answererId: null });
    expect(quiz.scores).toEqual({ a: 2, b: 0, c: 0 });
  });

  it("×なら点を引いて、同じ問題のまま押し直しにする", () => {
    const quiz = judge(press(withSettings("none", -1), "a"), "wrong");
    expect(quiz).toMatchObject({ round: 1, answererId: null });
    expect(quiz.scores).toEqual({ a: -1, b: 0, c: 0 });
  });

  it("△なら点を変えずに次の問題へ進む。誰も押していなくても使える", () => {
    const pressed = judge(press(withSettings("none", -1), "a"), "pass");
    expect(pressed).toMatchObject({ round: 2, scores: start.scores });
    expect(judge(start, "pass").round).toBe(2);
  });

  it("誰も押していなければ、○と×は使えない", () => {
    expect(judge(start, "correct")).toBe(start);
    expect(judge(start, "wrong")).toBe(start);
  });

  it("二重に届いた×は、次に押した人の誤答にならない", () => {
    const first = press(start, "a");
    const next = press(judge(first, "wrong"), "b");
    expect(
      operate(next, { type: "judge", turn: first.turn, result: "wrong" }),
    ).toBe(next);
  });
});

describe("直前の判定の記録", () => {
  it("判定の結果と番号を残し、次の人が押しても抜けても変えない", () => {
    const first = press(start, "a");
    const wrong = judge(first, "wrong");
    expect(wrong.undo).toMatchObject({ turn: first.turn, result: "wrong" });
    const left = removePlayer(press(wrong, "b"), "b");
    expect(left.undo).toBe(wrong.undo);
  });
});

describe("誤答した人の休み", () => {
  it("次の人が誤答するまで休み", () => {
    let quiz = judge(press(withSettings("untilNextWrong"), "a"), "wrong");
    expect(press(quiz, "a")).toBe(quiz);
    quiz = judge(press(quiz, "b"), "wrong");
    expect(quiz.restingIds).toEqual(["b"]);
    expect(press(quiz, "a").answererId).toBe("a");
  });

  it("休みなし", () => {
    const quiz = judge(press(withSettings("none"), "a"), "wrong");
    expect(press(quiz, "a").answererId).toBe("a");
  });

  it("その問題の間は休み。次の問題では押せる", () => {
    let quiz = judge(press(withSettings("untilNextRound"), "a"), "wrong");
    quiz = judge(press(quiz, "b"), "wrong");
    expect(quiz.restingIds).toEqual(["a", "b"]);
    quiz = judge(press(quiz, "c"), "correct");
    expect(press(quiz, "a").answererId).toBe("a");
  });
});

describe("解答権リセット", () => {
  const clear = (quiz: QuizState, turn = quiz.turn) =>
    operate(quiz, { type: "clearResting", turn });
  let resting = judge(press(withSettings("untilNextRound", -1), "a"), "wrong");
  resting = judge(press(resting, "b"), "wrong");

  it("同じ問題のまま、休みの人が全員また押せる。得点は変えない", () => {
    const quiz = clear(resting);
    expect(quiz).toEqual({ ...resting, restingIds: [] });
    expect(press(quiz, "a").answererId).toBe("a");
    expect(press(quiz, "b").answererId).toBe("b");
  });

  it("解答中の人がいる間は何も変えない", () => {
    const answering = press(resting, "c");
    expect(clear(answering)).toBe(answering);
  });

  it("休みの人がいないときと、遅れて届いたときは何も変えない", () => {
    expect(clear(start)).toBe(start);
    expect(clear(resting, resting.turn - 1)).toBe(resting);
  });
});

describe("取り消し", () => {
  it("得点、休み、問題の番号、解答権を判定の前に戻す", () => {
    const wrong = judge(press(withSettings("untilNextRound", -1), "a"), "wrong");
    const before = press(wrong, "b");
    const after = undo(judge(before, "correct"));
    expect(after).toEqual({ ...before, turn: after.turn, undo: null });
    expect(after.turn).toBeGreaterThan(before.turn);
  });

  it("判定のあとに手で直した得点は残す", () => {
    let quiz = judge(press(withSettings("none"), "a"), "correct");
    quiz = operate(quiz, { type: "adjustScore", playerId: "a", delta: 1 });
    expect(undo(quiz).scores.a).toBe(1);
  });

  it("解答中の人がいる間は何も変えない", () => {
    const answering = press(judge(start, "pass"), "a");
    expect(undo(answering)).toBe(answering);
  });

  it("1回分しか戻せない", () => {
    const quiz = undo(judge(judge(start, "pass"), "pass"));
    expect(quiz.round).toBe(2);
    expect(undo(quiz)).toBe(quiz);
  });
});

describe("得点の手直しと設定", () => {
  it("いない人の得点と、同じ設定では何も変えない", () => {
    expect(
      operate(start, { type: "adjustScore", playerId: "x", delta: 1 }),
    ).toBe(start);
    expect(
      operate(start, { type: "settings", settings: { ...start.settings } }),
    ).toBe(start);
  });
});

describe("やり直しと再開", () => {
  const played = judge(
    press(judge(press(withSettings("none"), "a"), "correct"), "b"),
    "wrong",
  );

  it("最初からやり直すと、設定だけが残る", () => {
    const quiz = operate(played, { type: "reset", turn: played.turn });
    expect(quiz).toEqual({
      ...start,
      settings: played.settings,
      turn: played.turn + 1,
    });
  });

  it("役割を変えて再開すると、得点と問題の番号が残る", () => {
    const quiz = startAsking(press(played, "c"));
    expect(quiz).toMatchObject({
      round: 2,
      scores: played.scores,
      answererId: null,
      restingIds: [],
      undo: null,
    });
  });
});

describe("removePlayer", () => {
  it("解答中の人が抜けたら、押し直しにする", () => {
    const quiz = press(start, "a");
    const left = removePlayer(quiz, "a");
    expect(left.answererId).toBeNull();
    expect(left.scores).toEqual({ b: 0, c: 0 });
    expect(buzz(left, "b", quiz.turn)).toBe(left);
  });

  it("抜けた人への判定は取り消せない", () => {
    const quiz = removePlayer(judge(press(start, "a"), "correct"), "a");
    expect(undo(quiz)).toBe(quiz);
  });
});

describe("parseQuizMessage", () => {
  it("正しい形だけを受け付ける", () => {
    const settings = { wrongRule: "none", correctPoints: 1, wrongPoints: -1 };
    for (const message of [
      { type: "buzz", turn: 1 },
      { type: "judge", turn: 1, result: "pass" },
      { type: "clearResting", turn: 1 },
      { type: "adjustScore", playerId: "a", delta: -1 },
      { type: "settings", settings },
    ]) {
      expect(parseQuizMessage(message)).toEqual(message);
    }
    for (const message of [
      {},
      { type: "win", turn: 1 },
      { type: "buzz" },
      { type: "buzz", turn: "1" },
      { type: "judge", turn: 1, result: "maybe" },
      { type: "adjustScore", playerId: "a", delta: 5 },
      { type: "settings" },
      { type: "settings", settings: { ...settings, wrongRule: "x" } },
      { type: "settings", settings: { ...settings, wrongPoints: 1 } },
      { type: "settings", settings: { ...settings, correctPoints: 1.5 } },
    ]) {
      expect(parseQuizMessage(message)).toBeNull();
    }
  });
});
