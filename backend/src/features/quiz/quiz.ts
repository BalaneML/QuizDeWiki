import type {
  JudgeResult,
  QuizClientMessage,
  QuizSettings,
  QuizState,
} from "../../../../shared/quiz";

const MAX_POINTS = 100;

export const initialQuizState: QuizState = {
  turn: 1,
  round: 1,
  answererId: null,
  restingIds: [],
  scores: {},
  settings: { wrongRule: "untilNextWrong", correctPoints: 1, wrongPoints: 0 },
  undo: null,
};

/** 0点で加える。すでにいる人なら何も変えない。 */
export function addPlayer(quiz: QuizState, playerId: string): QuizState {
  if (Object.hasOwn(quiz.scores, playerId)) return quiz;
  return { ...quiz, scores: { ...quiz.scores, [playerId]: 0 } };
}

/** 得点と休みから外す。解答権を持っていたら、押し直しにする。 */
export function removePlayer(quiz: QuizState, playerId: string): QuizState {
  if (!Object.hasOwn(quiz.scores, playerId)) return quiz;
  const { [playerId]: _, ...scores } = quiz.scores;
  const wasAnswering = quiz.answererId === playerId;
  return {
    ...quiz,
    scores,
    turn: wasAnswering ? quiz.turn + 1 : quiz.turn,
    answererId: wasAnswering ? null : quiz.answererId,
    restingIds: quiz.restingIds.filter((id) => id !== playerId),
    // いない人に解答権を戻せないので、取り消せないようにする
    undo:
      quiz.undo !== null &&
      (quiz.undo.answererId === playerId ||
        quiz.undo.restingIds.includes(playerId))
        ? null
        : quiz.undo,
  };
}

/** 出題を始める、または再開する。得点と問題の番号は残す。 */
export function startAsking(quiz: QuizState): QuizState {
  return {
    ...quiz,
    turn: quiz.turn + 1,
    answererId: null,
    restingIds: [],
    undo: null,
  };
}

/** 押した人に解答権を渡す。先に押した人がいるか、休みか、前の分なら何も変えない。 */
export function buzz(
  quiz: QuizState,
  playerId: string,
  turn: number,
): QuizState {
  if (quiz.answererId !== null || turn !== quiz.turn) return quiz;
  if (quiz.restingIds.includes(playerId)) return quiz;
  return { ...quiz, answererId: playerId };
}

/** 出題者の操作を行う。前の番号の操作や、今はできない操作なら何も変えない。 */
export function operate(
  quiz: QuizState,
  message: Exclude<QuizClientMessage, { type: "buzz" }>,
): QuizState {
  switch (message.type) {
    case "judge":
      return message.turn === quiz.turn ? judge(quiz, message.result) : quiz;
    case "undo":
      return message.turn === quiz.turn ? undo(quiz) : quiz;
    case "clearResting":
      return message.turn === quiz.turn ? clearResting(quiz) : quiz;
    case "reset":
      return message.turn === quiz.turn ? reset(quiz) : quiz;
    case "adjustScore":
      if (!Object.hasOwn(quiz.scores, message.playerId)) return quiz;
      return {
        ...quiz,
        scores: addPoints(quiz.scores, message.playerId, message.delta),
      };
    case "settings":
      return isSameSettings(quiz.settings, message.settings)
        ? quiz
        : { ...quiz, settings: message.settings };
  }
}

function judge(quiz: QuizState, result: JudgeResult): QuizState {
  const { answererId, restingIds, round, settings } = quiz;
  if (answererId === null && result !== "pass") return quiz;

  let points = 0;
  if (result === "correct") points = settings.correctPoints;
  if (result === "wrong") points = settings.wrongPoints;

  return {
    ...quiz,
    turn: quiz.turn + 1,
    round: result === "wrong" ? round : round + 1,
    answererId: null,
    restingIds:
      result === "wrong" && answererId !== null
        ? restAfterWrong(quiz, answererId)
        : [],
    scores: addPoints(quiz.scores, answererId, points),
    undo: { turn: quiz.turn, result, round, answererId, restingIds, points },
  };
}

function restAfterWrong(quiz: QuizState, answererId: string): string[] {
  switch (quiz.settings.wrongRule) {
    case "untilNextWrong":
      return [answererId];
    case "none":
      return [];
    case "untilNextRound":
      return [...quiz.restingIds, answererId];
  }
}

/** 直前の判定の前に戻す。判定のあとに手で直した得点は残す。解答中は、その人の解答権を奪うので使えない。 */
function undo(quiz: QuizState): QuizState {
  if (quiz.undo === null || quiz.answererId !== null) return quiz;
  const { round, answererId, restingIds, points } = quiz.undo;
  return {
    ...quiz,
    turn: quiz.turn + 1,
    round,
    answererId,
    restingIds,
    scores: addPoints(quiz.scores, answererId, -points),
    undo: null,
  };
}

/** 休みの人を全員押せるようにする。解答中は使えない。turn は増やさず、届く途中の「押した」を生かす。 */
function clearResting(quiz: QuizState): QuizState {
  if (quiz.restingIds.length === 0 || quiz.answererId !== null) return quiz;
  return { ...quiz, restingIds: [] };
}

/** 全員0点の第1問に戻す。設定は残す。 */
function reset(quiz: QuizState): QuizState {
  return {
    ...startAsking(quiz),
    round: 1,
    scores: Object.fromEntries(Object.keys(quiz.scores).map((id) => [id, 0])),
  };
}

function addPoints(
  scores: QuizState["scores"],
  playerId: string | null,
  points: number,
): QuizState["scores"] {
  if (playerId === null) return scores;
  return { ...scores, [playerId]: scores[playerId] + points };
}

function isSameSettings(a: QuizSettings, b: QuizSettings): boolean {
  return (
    a.wrongRule === b.wrongRule &&
    a.correctPoints === b.correctPoints &&
    a.wrongPoints === b.wrongPoints
  );
}

/** 届いた内容を検査する。出題中のメッセージでなければ null を返す。 */
export function parseQuizMessage(
  data: Record<string, unknown>,
): QuizClientMessage | null {
  const { type, turn, result, playerId, delta } = data;
  switch (type) {
    case "buzz":
    case "undo":
    case "clearResting":
    case "reset":
      return typeof turn === "number" ? { type, turn } : null;
    case "judge":
      if (typeof turn !== "number") return null;
      if (result !== "correct" && result !== "wrong" && result !== "pass") {
        return null;
      }
      return { type, turn, result };
    case "adjustScore":
      if (typeof playerId !== "string") return null;
      if (delta !== 1 && delta !== -1) return null;
      return { type, playerId, delta };
    case "settings": {
      const settings = parseSettings(data.settings);
      return settings === null ? null : { type, settings };
    }
    default:
      return null;
  }
}

function parseSettings(data: unknown): QuizSettings | null {
  if (typeof data !== "object" || data === null) return null;
  const { wrongRule, correctPoints, wrongPoints } = data as Record<
    string,
    unknown
  >;
  if (
    wrongRule !== "untilNextWrong" &&
    wrongRule !== "none" &&
    wrongRule !== "untilNextRound"
  ) {
    return null;
  }
  if (!isIntegerBetween(correctPoints, 0, MAX_POINTS)) return null;
  if (!isIntegerBetween(wrongPoints, -MAX_POINTS, 0)) return null;
  return { wrongRule, correctPoints, wrongPoints };
}

function isIntegerBetween(
  value: unknown,
  min: number,
  max: number,
): value is number {
  return Number.isInteger(value) && Number(value) >= min && Number(value) <= max;
}
