import { DurableObject } from "cloudflare:workers";
import type { LobbyClientMessage, LobbyState } from "../../shared/lobby";
import type { QuizClientMessage, QuizState } from "../../shared/quiz";
import type { Player, RoomServerMessage } from "../../shared/room";
import {
  changePhase,
  createLobby,
  isMember,
  join,
  leave,
  parseLobbyMessage,
  takeHost,
} from "./features/lobby/lobby";
import {
  addPlayer,
  buzz,
  initialQuizState,
  operate,
  parseQuizMessage,
  removePlayer,
  startAsking,
} from "./features/quiz/quiz";

const STATE_KEY = "room";
const MAX_NAME_LENGTH = 20;
const CLOSED: RoomServerMessage = { type: "closed" };

type RoomState = { lobby: LobbyState; quiz: QuizState };

/** 1部屋につき1つ動く。接続と保存と権限の確認を受け持ち、規則は各機能に任せる。 */
export class Room extends DurableObject<Env> {
  /** 部屋が作られていないか、終了していれば null */
  private state: RoomState | null = null;

  constructor(ctx: DurableObjectState, env: Env) {
    super(ctx, env);
    // 休止するとメモリの内容は消えるので、起動のたびに保存した状態を読み戻す
    ctx.blockConcurrencyWhile(async () => {
      this.state = (await ctx.storage.get<RoomState>(STATE_KEY)) ?? null;
    });
  }

  /** 部屋を作る。同じ番号の部屋がすでにあれば、何もせず false を返す。 */
  async create(roomName: string): Promise<boolean> {
    if (this.state !== null) return false;
    await this.save({ lobby: createLobby(roomName), quiz: initialQuizState });
    return true;
  }

  async fetch(request: Request): Promise<Response> {
    const player = readPlayer(new URL(request.url).searchParams);
    if (player === null) {
      return new Response("Invalid player", { status: 400 });
    }

    const { 0: client, 1: server } = new WebSocketPair();
    const response = new Response(null, { status: 101, webSocket: client });
    if (this.state === null) {
      // 接続を断ると画面には理由が伝わらないので、つないでから知らせる
      server.accept();
      server.send(JSON.stringify(CLOSED));
      server.close();
      return response;
    }

    this.ctx.acceptWebSocket(server);
    // 休止しても、どの接続が誰のものか分かるように付けておく
    server.serializeAttachment(player);
    const { lobby, quiz } = this.state;
    await this.save({
      lobby: join(lobby, player),
      quiz: addPlayer(quiz, player.id),
    });
    // 名簿が同じでも、つながっている人が変わったので知らせる
    this.broadcast();
    return response;
  }

  async webSocketMessage(
    ws: WebSocket,
    data: string | ArrayBuffer,
  ): Promise<void> {
    const content = parseObject(data);
    if (content === null || this.state === null) return;
    const { id } = ws.deserializeAttachment() as Player;
    if (!isMember(this.state.lobby, id)) return;

    const lobbyMessage = parseLobbyMessage(content);
    if (lobbyMessage !== null) {
      await this.handleLobby(this.state, id, lobbyMessage);
      return;
    }
    const quizMessage = parseQuizMessage(content);
    if (quizMessage !== null) await this.handleQuiz(this.state, id, quizMessage);
  }

  webSocketClose(ws: WebSocket): void {
    this.broadcast(ws);
  }

  webSocketError(ws: WebSocket): void {
    this.broadcast(ws);
  }

  private async handleLobby(
    { lobby, quiz }: RoomState,
    playerId: string,
    message: LobbyClientMessage,
  ): Promise<void> {
    switch (message.type) {
      case "end":
        if (lobby.hostId === playerId) await this.close();
        return;
      case "leave": {
        const left = leave(lobby, playerId);
        if (left.members.length === 0) return this.close();
        await this.update({ lobby: left, quiz: removePlayer(quiz, playerId) });
        // 同じ人が別の画面でも開いていれば、そちらも閉じる
        this.disconnect((id) => id === playerId);
        return;
      }
      case "takeHost":
        return this.update({
          lobby: takeHost(lobby, playerId, this.connectedIds(lobby)),
          quiz,
        });
      default: {
        const changed = changePhase(lobby, playerId, message);
        const started = changed !== lobby && changed.phase === "playing";
        return this.update({
          lobby: changed,
          quiz: started ? startAsking(quiz) : quiz,
        });
      }
    }
  }

  private async handleQuiz(
    { lobby, quiz }: RoomState,
    playerId: string,
    message: QuizClientMessage,
  ): Promise<void> {
    if (lobby.phase !== "playing") return;
    const isQuestioner = lobby.questionerId === playerId;
    if (message.type === "buzz") {
      if (isQuestioner) return;
      return this.update({ lobby, quiz: buzz(quiz, playerId, message.turn) });
    }
    if (isQuestioner) await this.update({ lobby, quiz: operate(quiz, message) });
  }

  /** 状態が変わったときだけ、保存して全員に送る。 */
  private async update(updated: RoomState): Promise<void> {
    if (await this.save(updated)) this.broadcast();
  }

  /** 状態が変わったときだけ保存し、true を返す。 */
  private async save(updated: RoomState): Promise<boolean> {
    if (
      updated.lobby === this.state?.lobby &&
      updated.quiz === this.state.quiz
    ) {
      return false;
    }
    // 待たずに先に書き換える。間に別の「押した」が入り込む余地をなくすため
    this.state = updated;
    await this.ctx.storage.put(STATE_KEY, updated);
    return true;
  }

  /** 部屋を消して、全員の接続を閉じる。 */
  private async close(): Promise<void> {
    this.state = null;
    await this.ctx.storage.deleteAll();
    this.disconnect(() => true);
  }

  private disconnect(isTarget: (playerId: string) => boolean): void {
    for (const ws of this.ctx.getWebSockets()) {
      if (!isTarget((ws.deserializeAttachment() as Player).id)) continue;
      send(ws, CLOSED);
      ws.close(1000);
    }
  }

  /** 名簿にいる人の、つながっている接続。closing は閉じている途中の接続 */
  private connections(lobby: LobbyState, closing?: WebSocket) {
    return this.ctx
      .getWebSockets()
      .filter((ws) => ws !== closing && ws.readyState === WebSocket.OPEN)
      .map((ws) => ({ ws, id: (ws.deserializeAttachment() as Player).id }))
      .filter(({ id }) => isMember(lobby, id));
  }

  private connectedIds(lobby: LobbyState, closing?: WebSocket): string[] {
    return [...new Set(this.connections(lobby, closing).map(({ id }) => id))];
  }

  private broadcast(closing?: WebSocket): void {
    if (this.state === null) return;
    const { lobby, quiz } = this.state;
    const connectedIds = this.connectedIds(lobby, closing);
    for (const { ws } of this.connections(lobby, closing)) {
      send(ws, { type: "room", lobby, quiz, connectedIds });
    }
  }
}

function send(ws: WebSocket, message: RoomServerMessage): void {
  try {
    ws.send(JSON.stringify(message));
  } catch {
    // 切れかけの接続。つなぎ直したときに最新の状態が届く
  }
}

function parseObject(
  data: string | ArrayBuffer,
): Record<string, unknown> | null {
  if (typeof data !== "string") return null;
  try {
    const content: unknown = JSON.parse(data);
    return typeof content === "object"
      ? (content as Record<string, unknown> | null)
      : null;
  } catch {
    return null;
  }
}

function readPlayer(params: URLSearchParams): Player | null {
  const id = params.get("playerId") ?? "";
  const name = cleanName(params.get("name") ?? "");
  if (!/^[a-z0-9]{1,32}$/.test(id) || name === null) return null;
  return { id, name };
}

/** 人と部屋の名前を整える。空か、長すぎれば null を返す。 */
export function cleanName(text: string): string | null {
  const name = text.trim();
  return name === "" || [...name].length > MAX_NAME_LENGTH ? null : name;
}
