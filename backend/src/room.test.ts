import { evictDurableObject } from "cloudflare:test";
import { env, exports } from "cloudflare:workers";
import { describe, expect, it } from "vitest";
import type {
  RoomClientMessage,
  RoomServerMessage,
  RoomView,
} from "../../shared/room";

const create = (room: string, roomName = "テスト") =>
  exports.default.fetch(`https://example.com/api/rooms/${room}`, {
    method: "POST",
    body: roomName,
  });

async function connect(room: string, name: string) {
  const id = name.toLowerCase();
  const params = new URLSearchParams({ name, playerId: id });
  const response = await exports.default.fetch(
    `https://example.com/api/rooms/${room}/ws?${params}`,
    { headers: { Upgrade: "websocket" } },
  );
  const ws = response.webSocket;
  if (ws === null) throw new Error(`接続できない: ${response.status}`);

  const messages: RoomServerMessage[] = [];
  ws.addEventListener("message", (event) => {
    messages.push(JSON.parse(event.data as string) as RoomServerMessage);
  });
  ws.accept();

  function view(): RoomView {
    const last = messages.at(-1);
    if (last?.type !== "room") throw new Error("部屋の状態が届いていない");
    return last;
  }
  return {
    id,
    messages,
    view,
    send: (message: RoomClientMessage) => ws.send(JSON.stringify(message)),
    raw: (text: string) => ws.send(text),
    close: () => ws.close(),
    /** 届いた状態が条件を満たすまで待つ */
    until: (condition: (view: RoomView) => boolean) =>
      expect.poll(() => condition(view())).toBe(true),
    closed: () => expect.poll(() => messages.at(-1)?.type).toBe("closed"),
  };
}

type Client = Awaited<ReturnType<typeof connect>>;

/** 部屋を作って全員が入り、最初の人を Host と出題者にして始める */
async function startGame(room: string, names: string[]): Promise<Client[]> {
  await create(room);
  const clients: Client[] = [];
  for (const name of names) clients.push(await connect(room, name));
  const [host] = clients;
  await host.until((v) => v.connectedIds.length === names.length);
  host.send({ type: "closeEntry" });
  host.send({ type: "assign", questionerId: host.id });
  await Promise.all(
    clients.map((c) => c.until((v) => v.lobby.phase === "playing")),
  );
  return clients;
}

/** 余分な通知が後から届かないことを見るために、少しだけ待つ */
const settle = () => new Promise((resolve) => setTimeout(resolve, 100));

describe("Room", () => {
  it("4人がほぼ同時に押しても、全員に同じ1人だけが通知される", async () => {
    const clients = await startGame("same01", [
      "Host",
      "Alice",
      "Bob",
      "Carol",
      "Dave",
    ]);
    const [host, ...players] = clients;
    await settle();
    clients.forEach((c) => c.messages.splice(0, c.messages.length - 1));

    for (let round = 1; round <= 20; round++) {
      const { turn } = host.view().quiz;
      players.forEach((p) => p.send({ type: "buzz", turn }));
      await Promise.all(
        clients.map((c) => c.until((v) => v.quiz.answererId !== null)),
      );
      // 二重に押しても、1問しか進まない
      host.send({ type: "judge", turn, result: "correct" });
      host.send({ type: "judge", turn, result: "correct" });
      await Promise.all(
        clients.map((c) => c.until((v) => v.quiz.round === round + 1)),
      );
    }
    await settle();

    // 始めの状態1回 + 20問 ×（解答権1回 + 判定1回）。それ以外は届かない
    for (const c of clients) {
      expect(c.messages).toHaveLength(41);
      expect(c.messages).toEqual(host.messages);
    }
    const scores = Object.values(host.view().quiz.scores);
    expect(scores.reduce((sum, score) => sum + score, 0)).toBe(20);
  });

  it("出題者は押せず、出題者以外は判定できない", async () => {
    const [host, alice] = await startGame("role01", ["Host", "Alice"]);
    const { turn } = host.view().quiz;
    host.send({ type: "buzz", turn });
    alice.send({ type: "judge", turn, result: "pass" });
    alice.send({ type: "adjustScore", playerId: "alice", delta: 1 });
    await settle();
    expect(alice.view().quiz).toMatchObject({
      round: 1,
      answererId: null,
      scores: { alice: 0 },
    });
  });

  it("始める前は押せない", async () => {
    await create("early1");
    const host = await connect("early1", "Host");
    const alice = await connect("early1", "Alice");
    alice.send({ type: "buzz", turn: 1 });
    await settle();
    expect(host.view().quiz.answererId).toBeNull();
  });

  it("途中から入った人は、今の状態を受け取り、0点の回答者になる", async () => {
    const [host, alice] = await startGame("late01", ["Host", "Alice"]);
    alice.send({ type: "buzz", turn: host.view().quiz.turn });
    await host.until((v) => v.quiz.answererId === "alice");

    const bob = await connect("late01", "Bob");
    await bob.until((v) => v.quiz.answererId === "alice");
    expect(bob.view().quiz.scores.bob).toBe(0);
    host.send({ type: "judge", turn: host.view().quiz.turn, result: "wrong" });
    await bob.until((v) => v.quiz.answererId === null);
    bob.send({ type: "buzz", turn: bob.view().quiz.turn });
    await host.until((v) => v.quiz.answererId === "bob");
  });

  it("部屋が休止しても、解答権と接続が残る", async () => {
    const [host, alice] = await startGame("sleep1", ["Host", "Alice"]);
    alice.send({ type: "buzz", turn: host.view().quiz.turn });
    await host.until((v) => v.quiz.answererId === "alice");

    await evictDurableObject(env.ROOM.getByName("sleep1"));

    host.send({ type: "judge", turn: host.view().quiz.turn, result: "correct" });
    await alice.until((v) => v.quiz.scores.alice === 1);
    expect(alice.view().connectedIds.sort()).toEqual(["alice", "host"]);
  });

  it("接続が切れた人は不在になり、戻ると得点と役割が残っている", async () => {
    const [host, alice] = await startGame("gone01", ["Host", "Alice"]);
    host.send({ type: "adjustScore", playerId: "alice", delta: 1 });
    await alice.until((v) => v.quiz.scores.alice === 1);

    host.close();
    await alice.until((v) => !v.connectedIds.includes("host"));
    expect(alice.view().lobby.members).toHaveLength(2);

    const back = await connect("gone01", "Host");
    await alice.until((v) => v.connectedIds.includes("host"));
    await back.until((v) => v.connectedIds.includes("alice"));
    expect(back.view().lobby).toMatchObject({
      hostId: "host",
      questionerId: "host",
    });
    expect(back.view().quiz.scores.alice).toBe(1);
  });

  it("Host を引き継げるのは、Host がいない間だけ", async () => {
    const [host, alice] = await startGame("host01", ["Host", "Alice"]);
    alice.send({ type: "takeHost" });
    await settle();
    expect(alice.view().lobby.hostId).toBe("host");

    host.close();
    await alice.until((v) => !v.connectedIds.includes("host"));
    alice.send({ type: "takeHost" });
    await alice.until((v) => v.lobby.hostId === "alice");
  });

  it("抜けた人は名簿と得点から消え、出題者なら振り分けへ戻る", async () => {
    const [host, alice] = await startGame("leave1", ["Host", "Alice"]);
    host.send({ type: "leave" });
    await alice.until((v) => v.lobby.phase === "assigning");
    expect(alice.view().lobby.members.map((m) => m.id)).toEqual(["alice"]);
    expect(alice.view().quiz.scores).toEqual({ alice: 0 });
    await host.closed();
  });

  it("Host が終了すると全員に知らせ、その部屋には入れなくなる", async () => {
    const [host, alice] = await startGame("end001", ["Host", "Alice"]);
    alice.send({ type: "end" });
    await settle();
    expect(alice.messages.at(-1)?.type).toBe("room");

    host.send({ type: "end" });
    await Promise.all([host.closed(), alice.closed()]);
    await (await connect("end001", "Bob")).closed();
  });

  it("全員が抜けたら部屋を消す", async () => {
    await create("empty1");
    const host = await connect("empty1", "Host");
    host.send({ type: "leave" });
    await host.closed();
    expect((await create("empty1")).status).toBe(201);
  });

  it("別の部屋には影響しない", async () => {
    const [hostA, alice] = await startGame("roomaa", ["Host", "Alice"]);
    const [, bob] = await startGame("roombb", ["Host", "Bob"]);
    alice.send({ type: "buzz", turn: hostA.view().quiz.turn });
    await hostA.until((v) => v.quiz.answererId === "alice");
    await settle();
    expect(bob.view().quiz.answererId).toBeNull();
  });

  it("形の違うメッセージは無視する", async () => {
    const [host, alice] = await startGame("bad001", ["Host", "Alice"]);
    for (const text of ["hello", "null", "[]", "1", '{"type":"buzz"}']) {
      alice.raw(text);
    }
    alice.send({ type: "buzz", turn: host.view().quiz.turn });
    await host.until((v) => v.quiz.answererId === "alice");
  });

  it("作られていない部屋には入れず、同じ番号の部屋は2つ作れない", async () => {
    await (await connect("none01", "Alice")).closed();
    expect((await create("twice1")).status).toBe(201);
    expect((await create("twice1")).status).toBe(409);
  });

  it("名前や部屋の番号が正しくなければ断る", async () => {
    const get = (path: string) =>
      exports.default.fetch(`https://example.com${path}`, {
        headers: { Upgrade: "websocket" },
      });
    expect((await get("/api/rooms/abc123/ws?playerId=a&name=")).status).toBe(400);
    expect(
      (await get(`/api/rooms/abc123/ws?playerId=a&name=${"x".repeat(21)}`)).status,
    ).toBe(400);
    expect((await get("/api/rooms/abc123/ws?name=Alice")).status).toBe(400);
    expect((await get("/api/rooms/ABC/ws?playerId=a&name=Alice")).status).toBe(404);
    expect((await get("/api/other")).status).toBe(404);
    expect((await create("abc123", " ")).status).toBe(400);
    expect((await create("abc123", "x".repeat(21))).status).toBe(400);
  });
});
