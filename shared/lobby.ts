import type { Player } from "./room";

/** 名簿と役割で、画面とサーバーがやり取りする型。処理は書かない。 */

/** waiting：人を待つ、assigning：Host が役割を決める、playing：出題する */
export type Phase = "waiting" | "assigning" | "playing";

export type LobbyState = {
  roomName: string;
  phase: Phase;
  /** 入った順。接続が切れただけの人も残る */
  members: Player[];
  hostId: string | null;
  questionerId: string | null;
};

/** 画面 → サーバー */
export type LobbyClientMessage =
  /** 待機をしめきり、役割を決める段階へ進む */
  | { type: "closeEntry" }
  /** 出題者を決めて、出題を始める */
  | { type: "assign"; questionerId: string }
  /** 出題をやめて、役割を決める段階へ戻る */
  | { type: "reassign" }
  | { type: "takeHost" }
  | { type: "leave" }
  | { type: "end" };
