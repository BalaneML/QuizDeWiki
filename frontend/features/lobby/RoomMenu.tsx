import type { LobbyClientMessage, LobbyState } from "../../../shared/lobby";

type Props = {
  lobby: LobbyState;
  connectedIds: string[];
  playerId: string;
  send: (message: LobbyClientMessage) => void;
  /** 入口の画面へ戻る */
  onExit: () => void;
};

/** どの段階でも使える、部屋の操作 */
export function RoomMenu({
  lobby,
  connectedIds,
  playerId,
  send,
  onExit,
}: Props) {
  const { phase, hostId } = lobby;
  const isHost = hostId === playerId;
  const hostIsAbsent = hostId === null || !connectedIds.includes(hostId);

  function end() {
    if (!window.confirm("部屋を終了して、全員を退出させますか？")) return;
    send({ type: "end" });
    onExit();
  }

  function leave() {
    send({ type: "leave" });
    onExit();
  }

  return (
    <nav className="room-menu" aria-label="部屋の操作">
      {!isHost && hostIsAbsent && (
        <button type="button" onClick={() => send({ type: "takeHost" })}>
          Host を引き継ぐ
        </button>
      )}
      {isHost && phase === "playing" && (
        <button type="button" onClick={() => send({ type: "reassign" })}>
          役割を変える
        </button>
      )}
      {isHost && (
        <button type="button" onClick={end}>
          {phase === "waiting" ? "キャンセル" : "部屋を終了"}
        </button>
      )}
      <button type="button" onClick={leave}>
        抜ける
      </button>
    </nav>
  );
}
