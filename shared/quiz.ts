/** 出題中に、画面とサーバーがやり取りする型。処理は書かない。 */

/** 誤答した人の休み方。untilNextWrong：次の人が誤答するまで、none：なし、untilNextRound：その問題の間 */
export type WrongRule = "untilNextWrong" | "none" | "untilNextRound";

export type QuizSettings = {
  wrongRule: WrongRule;
  /** 0〜100 */
  correctPoints: number;
  /** -100〜0 */
  wrongPoints: number;
};

/** pass は、誰も正解しないまま次の問題へ進むこと（△） */
export type JudgeResult = "correct" | "wrong" | "pass";

export type QuizState = {
  /** 判定、取り消し、やり直し、再開のたびに増える番号。遅れて届いた操作を見分けるために使う */
  turn: number;
  /** 何問目か。1から始まる */
  round: number;
  /** 解答権を持つ人。まだ誰も押していなければ null */
  answererId: string | null;
  /** 誤答して、今は押せない人 */
  restingIds: string[];
  /** 名簿にいる全員の得点 */
  scores: Record<string, number>;
  settings: QuizSettings;
  /** 直前の判定と、その前の様子。取り消せる判定が無ければ null */
  undo: {
    /** 判定したときの番号。画面が新しい判定を見分けて音を鳴らすのにも使う */
    turn: number;
    result: JudgeResult;
    round: number;
    answererId: string | null;
    restingIds: string[];
    /** 直前の判定で加えた点 */
    points: number;
  } | null;
};

/** 画面 → サーバー。turn は、画面に出ている番号 */
export type QuizClientMessage =
  | { type: "buzz"; turn: number }
  | { type: "judge"; turn: number; result: JudgeResult }
  | { type: "undo"; turn: number }
  /** 同じ問題のまま、休みの人を全員押せるようにする */
  | { type: "clearResting"; turn: number }
  | { type: "reset"; turn: number }
  | { type: "adjustScore"; playerId: string; delta: 1 | -1 }
  | { type: "settings"; settings: QuizSettings };
