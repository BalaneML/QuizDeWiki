import { useState } from "react";
import type { LobbyClientMessage, LobbyState } from "../../../shared/lobby";
import { RenameForm } from "./RenameForm";

type Props = {
  lobby: LobbyState;
  connectedIds: string[];
  playerId: string;
  send: (message: LobbyClientMessage) => void;
  onRename: (name: string) => void;
  /** 入口の画面へ戻る */
  onExit: () => void;
};

/** どの段階でも使える、部屋の操作 */
export function RoomMenu({
  lobby,
  connectedIds,
  playerId,
  send,
  onRename,
  onExit,
}: Props) {
  const [renaming, setRenaming] = useState(false);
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

  if (renaming) {
    return (
      <RenameForm
        currentName={lobby.members.find((m) => m.id === playerId)?.name ?? ""}
        onRename={onRename}
        onClose={() => setRenaming(false)}
      />
    );
  }

  return (
    <nav className="room-menu" aria-label="部屋の操作">
      {!isHost && hostIsAbsent && (
        <button type="button" onClick={() => send({ type: "takeHost" })}>
          ホストを引き継ぐ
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
      <button type="button" onClick={() => setRenaming(true)}>
        名前を変える
      </button>
      <button type="button" onClick={leave}>
        抜ける
      </button>
    </nav>
  );
}
