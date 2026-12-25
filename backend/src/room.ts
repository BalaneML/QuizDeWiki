import { DurableObject } from "cloudflare:workers";
import type {
  BuzzerServerMessage,
  BuzzerState,
  Player,
} from "../../shared/buzzer";
import {
  buzz,
  initialBuzzerState,
  next,
  parseBuzzerMessage,
} from "./features/buzzer/buzzer";

const BUZZER_KEY = "buzzer";
const MAX_NAME_LENGTH = 20;

/** 1部屋につき1つ動く。接続と保存を受け持ち、判定は各機能に任せる。 */
export class Room extends DurableObject<Env> {
  private buzzer: BuzzerState = initialBuzzerState;

  constructor(ctx: DurableObjectState, env: Env) {
    super(ctx, env);
    // 休止するとメモリの内容は消えるので、起動のたびに保存した状態を読み戻す
    ctx.blockConcurrencyWhile(async () => {
      this.buzzer =
        (await ctx.storage.get<BuzzerState>(BUZZER_KEY)) ?? initialBuzzerState;
    });
  }

  async fetch(request: Request): Promise<Response> {
    const player = readPlayer(new URL(request.url).searchParams);
    if (player === null) {
      return new Response("Invalid player", { status: 400 });
    }

    const { 0: client, 1: server } = new WebSocketPair();
    this.ctx.acceptWebSocket(server);
    // 休止しても、どの接続が誰のものか分かるように付けておく
    server.serializeAttachment(player);
    server.send(this.buzzerMessage());
    return new Response(null, { status: 101, webSocket: client });
  }

  async webSocketMessage(
    ws: WebSocket,
    data: string | ArrayBuffer,
  ): Promise<void> {
    if (typeof data !== "string") return;
    const message = parseBuzzerMessage(data);
    if (message === null) return;

    const player = ws.deserializeAttachment() as Player;
    const updated =
      message.type === "buzz"
        ? buzz(this.buzzer, player, message.round)
        : next(this.buzzer, message.round);
    if (updated === this.buzzer) return;

    // 待たずに先に書き換える。間に別の「押した」が入り込む余地をなくすため
    this.buzzer = updated;
    await this.ctx.storage.put(BUZZER_KEY, updated);
    this.broadcast(this.buzzerMessage());
  }

  private buzzerMessage(): string {
    const message: BuzzerServerMessage = { type: "buzzer", state: this.buzzer };
    return JSON.stringify(message);
  }

  private broadcast(text: string): void {
    for (const ws of this.ctx.getWebSockets()) {
      try {
        ws.send(text);
      } catch {
        // 切れかけの接続。つなぎ直したときに最新の状態が届く
      }
    }
  }
}

function readPlayer(params: URLSearchParams): Player | null {
  const id = params.get("playerId") ?? "";
  const name = (params.get("name") ?? "").trim();
  if (!/^[a-z0-9]{1,32}$/.test(id)) return null;
  if (name === "" || [...name].length > MAX_NAME_LENGTH) return null;
  return { id, name };
}
