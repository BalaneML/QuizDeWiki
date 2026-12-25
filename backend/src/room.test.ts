import { evictDurableObject } from "cloudflare:test";
import { env, exports } from "cloudflare:workers";
import { describe, expect, it } from "vitest";
import type { BuzzerServerMessage, BuzzerState } from "../../shared/buzzer";

const NAMES = ["Alice", "Bob", "Carol", "Dave"];

async function connect(room: string, name: string) {
  const params = new URLSearchParams({ name, playerId: name.toLowerCase() });
  const response = await exports.default.fetch(
    `https://example.com/api/rooms/${room}/ws?${params}`,
    { headers: { Upgrade: "websocket" } },
  );
  const ws = response.webSocket;
  if (ws === null) throw new Error(`接続できない: ${response.status}`);

  const states: BuzzerState[] = [];
  ws.addEventListener("message", (event) => {
    const message = JSON.parse(event.data as string) as BuzzerServerMessage;
    states.push(message.state);
  });
  ws.accept();
  return {
    states,
    send: (type: "buzz" | "next", round: number) =>
      ws.send(JSON.stringify({ type, round })),
    raw: (text: string) => ws.send(text),
    received: (count: number) =>
      expect.poll(() => states.length).toBeGreaterThanOrEqual(count),
  };
}

/** 余分な通知が後から届かないことを見るために、少しだけ待つ */
const settle = () => new Promise((resolve) => setTimeout(resolve, 100));

describe("Room", () => {
  it("4人がほぼ同時に押しても、全員に同じ1人だけが通知される", async () => {
    const players = await Promise.all(NAMES.map((n) => connect("same01", n)));
    await Promise.all(players.map((p) => p.received(1)));

    for (let round = 1; round <= 20; round++) {
      players.forEach((p) => p.send("buzz", round));
      await Promise.all(players.map((p) => p.received(round * 2)));
      players.forEach((p) => p.send("next", round));
      await Promise.all(players.map((p) => p.received(round * 2 + 1)));
    }
    await settle();

    // 最初の状態1回 + 20問 ×（解答権1回 + 次へ1回）。それ以外は届かない
    for (const p of players) {
      expect(p.states).toHaveLength(41);
      expect(p.states).toEqual(players[0].states);
    }
    const winners = players[0].states.filter((s) => s.winner !== null);
    expect(winners.map((s) => s.round)).toEqual(
      Array.from({ length: 20 }, (_, i) => i + 1),
    );
  });

  it("後から入った人にも、今の状態が届く", async () => {
    const alice = await connect("late01", "Alice");
    alice.send("buzz", 1);
    await alice.received(2);

    const bob = await connect("late01", "Bob");
    await bob.received(1);
    expect(bob.states[0].winner?.name).toBe("Alice");
  });

  it("部屋が休止しても、解答権と接続が残る", async () => {
    const alice = await connect("sleep1", "Alice");
    const bob = await connect("sleep1", "Bob");
    alice.send("buzz", 1);
    await bob.received(2);

    await evictDurableObject(env.ROOM.getByName("sleep1"));

    bob.send("buzz", 1);
    bob.send("next", 1);
    await bob.received(3);
    expect(bob.states[1].winner?.name).toBe("Alice");
    expect(bob.states[2]).toEqual({ round: 2, winner: null });
    bob.send("buzz", 2);
    await alice.received(4);
    expect(alice.states[3].winner?.name).toBe("Bob");
  });

  it("別の部屋には影響しない", async () => {
    const alice = await connect("roomaa", "Alice");
    const bob = await connect("roombb", "Bob");
    alice.send("buzz", 1);
    await alice.received(2);
    await settle();
    expect(bob.states).toEqual([{ round: 1, winner: null }]);
  });

  it("形の違うメッセージは無視する", async () => {
    const alice = await connect("bad001", "Alice");
    alice.raw("hello");
    alice.raw('{"type":"buzz"}');
    alice.send("buzz", 1);
    await alice.received(2);
    expect(alice.states[1].winner?.name).toBe("Alice");
  });

  it("名前や部屋の番号が正しくなければ、接続を断る", async () => {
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
  });
});
