import type { LobbyClientMessage, LobbyState } from "../../../../shared/lobby";
import type { Player } from "../../../../shared/room";

export function createLobby(roomName: string): LobbyState {
  return {
    roomName,
    phase: "waiting",
    members: [],
    hostId: null,
    questionerId: null,
  };
}

/** 名簿に加える。最初に入った人が Host になる。つなぎ直しなら何も変えない。 */
export function join(lobby: LobbyState, player: Player): LobbyState {
  const known = lobby.members.find((m) => m.id === player.id);
  if (known === undefined) {
    const hostId = lobby.members.length === 0 ? player.id : lobby.hostId;
    return { ...lobby, hostId, members: [...lobby.members, player] };
  }
  if (known.name === player.name) return lobby;
  return {
    ...lobby,
    members: lobby.members.map((m) => (m.id === player.id ? player : m)),
  };
}

/** 名簿から外す。出題者が抜けたら、役割を決める段階へ戻る。 */
export function leave(lobby: LobbyState, playerId: string): LobbyState {
  if (!isMember(lobby, playerId)) return lobby;
  const wasQuestioner = lobby.questionerId === playerId;
  return {
    ...lobby,
    members: lobby.members.filter((m) => m.id !== playerId),
    hostId: lobby.hostId === playerId ? null : lobby.hostId,
    questionerId: wasQuestioner ? null : lobby.questionerId,
    phase:
      wasQuestioner && lobby.phase === "playing" ? "assigning" : lobby.phase,
  };
}

/** Host がいない間だけ、名簿にいる人が Host になれる。 */
export function takeHost(
  lobby: LobbyState,
  playerId: string,
  connectedIds: string[],
): LobbyState {
  if (!isMember(lobby, playerId) || lobby.hostId === playerId) return lobby;
  if (lobby.hostId !== null && connectedIds.includes(lobby.hostId)) return lobby;
  return { ...lobby, hostId: playerId };
}

/** 段階を進める、または戻す。Host 以外の操作と、今の段階に合わない操作では何も変えない。 */
export function changePhase(
  lobby: LobbyState,
  playerId: string,
  message: Extract<
    LobbyClientMessage,
    { type: "closeEntry" | "assign" | "reassign" }
  >,
): LobbyState {
  if (lobby.hostId !== playerId) return lobby;
  switch (message.type) {
    case "closeEntry":
      if (lobby.phase !== "waiting") return lobby;
      return { ...lobby, phase: "assigning" };
    case "assign":
      if (lobby.phase !== "assigning") return lobby;
      if (!isMember(lobby, message.questionerId)) return lobby;
      return {
        ...lobby,
        phase: "playing",
        questionerId: message.questionerId,
      };
    case "reassign":
      if (lobby.phase !== "playing") return lobby;
      return { ...lobby, phase: "assigning" };
  }
}

export function isMember(lobby: LobbyState, playerId: string): boolean {
  return lobby.members.some((m) => m.id === playerId);
}

/** 届いた内容を検査する。名簿と役割のメッセージでなければ null を返す。 */
export function parseLobbyMessage(
  data: Record<string, unknown>,
): LobbyClientMessage | null {
  switch (data.type) {
    case "closeEntry":
    case "reassign":
    case "takeHost":
    case "leave":
    case "end":
      return { type: data.type };
    case "assign":
      if (typeof data.questionerId !== "string") return null;
      return { type: "assign", questionerId: data.questionerId };
    default:
      return null;
  }
}
