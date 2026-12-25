import type { LobbyClientMessage, LobbyState } from "./lobby";
import type { QuizClientMessage, QuizState } from "./quiz";

/** 部屋全体で、画面とサーバーがやり取りする型。処理は書かない。 */

export type Player = {
  id: string;
  name: string;
};

/** 画面 → サーバー */
export type RoomClientMessage = LobbyClientMessage | QuizClientMessage;

export type RoomView = {
  lobby: LobbyState;
  quiz: QuizState;
  /** 今つながっている人の ID */
  connectedIds: string[];
};

/** サーバー → 画面。closed は、部屋が無いか、終了したことを表す */
export type RoomServerMessage =
  | ({ type: "room" } & RoomView)
  | { type: "closed" };
