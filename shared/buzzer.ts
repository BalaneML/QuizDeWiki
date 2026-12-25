/** 早押しで、画面とサーバーがやり取りする型。処理は書かない。 */

export type Player = {
  id: string;
  name: string;
};

export type BuzzerState = {
  /** 何問目か。1から始まる */
  round: number;
  /** 解答権を持つ人。まだ誰も押していなければ null */
  winner: Player | null;
};

/** 画面 → サーバー。round は、画面に出ている問題の番号 */
export type BuzzerClientMessage =
  | { type: "buzz"; round: number }
  | { type: "next"; round: number };

/** サーバー → 画面 */
export type BuzzerServerMessage = { type: "buzzer"; state: BuzzerState };
