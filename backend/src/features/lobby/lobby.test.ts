import { describe, expect, it } from "vitest";
import {
  changePhase,
  createLobby,
  join,
  leave,
  parseLobbyMessage,
  takeHost,
} from "./lobby";

const alice = { id: "a", name: "Alice" };
const bob = { id: "b", name: "Bob" };

const waiting = join(join(createLobby("部屋"), alice), bob);
const assigning = changePhase(waiting, "a", { type: "closeEntry" });
const playing = changePhase(assigning, "a", {
  type: "assign",
  questionerId: "b",
});

describe("join", () => {
  it("最初に入った人が Host になる", () => {
    expect(waiting.hostId).toBe("a");
    expect(waiting.members).toEqual([alice, bob]);
  });

  it("つなぎ直しでは何も変えず、名前が違えば名前だけ変える", () => {
    expect(join(waiting, { ...bob })).toBe(waiting);
    const renamed = join(waiting, { id: "b", name: "Bobby" });
    expect(renamed.members.map((m) => m.name)).toEqual(["Alice", "Bobby"]);
  });
});

describe("changePhase", () => {
  it("待機、振り分け、出題の順に進み、振り分けへ戻れる", () => {
    expect(assigning.phase).toBe("assigning");
    expect(playing).toMatchObject({ phase: "playing", questionerId: "b" });
    expect(changePhase(playing, "a", { type: "reassign" }).phase).toBe(
      "assigning",
    );
  });

  it("Host 以外の操作では何も変えない", () => {
    expect(changePhase(waiting, "b", { type: "closeEntry" })).toBe(waiting);
    expect(changePhase(playing, "b", { type: "reassign" })).toBe(playing);
  });

  it("今の段階に合わない操作と、いない人の指名では何も変えない", () => {
    expect(changePhase(playing, "a", { type: "closeEntry" })).toBe(playing);
    expect(
      changePhase(waiting, "a", { type: "assign", questionerId: "b" }),
    ).toBe(waiting);
    expect(
      changePhase(assigning, "a", { type: "assign", questionerId: "x" }),
    ).toBe(assigning);
  });
});

describe("leave", () => {
  it("出題者が抜けたら、振り分けへ戻る", () => {
    expect(leave(playing, "b")).toMatchObject({
      phase: "assigning",
      questionerId: null,
      members: [alice],
    });
  });

  it("Host が抜けたら、Host を空ける", () => {
    expect(leave(playing, "a")).toMatchObject({
      phase: "playing",
      hostId: null,
    });
  });
});

describe("takeHost", () => {
  it("Host がいない間だけ引き継げる", () => {
    expect(takeHost(waiting, "b", ["a", "b"])).toBe(waiting);
    expect(takeHost(waiting, "b", ["b"]).hostId).toBe("b");
    expect(takeHost(leave(waiting, "a"), "b", ["b"]).hostId).toBe("b");
  });

  it("名簿にいない人は引き継げない", () => {
    expect(takeHost(waiting, "x", ["x"])).toBe(waiting);
  });
});

describe("parseLobbyMessage", () => {
  it("正しい形だけを受け付ける", () => {
    expect(parseLobbyMessage({ type: "assign", questionerId: "a" })).toEqual({
      type: "assign",
      questionerId: "a",
    });
    expect(parseLobbyMessage({ type: "assign" })).toBeNull();
    expect(parseLobbyMessage({ type: "buzz", turn: 1 })).toBeNull();
  });
});
