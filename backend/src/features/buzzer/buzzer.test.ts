import { describe, expect, it } from "vitest";
import { buzz, initialBuzzerState, next, parseBuzzerMessage } from "./buzzer";

const alice = { id: "a", name: "Alice" };
const bob = { id: "b", name: "Bob" };

describe("buzz", () => {
  it("最初に押した人に解答権を渡す", () => {
    expect(buzz(initialBuzzerState, alice, 1).winner).toEqual(alice);
  });

  it("2番目以降に押した人は無視する", () => {
    const state = buzz(initialBuzzerState, alice, 1);
    expect(buzz(state, bob, 1)).toBe(state);
  });

  it("前の問題の「押した」が遅れて届いても無視する", () => {
    const state = next(buzz(initialBuzzerState, alice, 1), 1);
    expect(buzz(state, bob, 1)).toBe(state);
    expect(buzz(state, bob, 2).winner).toEqual(bob);
  });
});

describe("next", () => {
  it("解答権を空にして、次の問題へ進む", () => {
    const state = buzz(initialBuzzerState, alice, 1);
    expect(next(state, 1)).toEqual({ round: 2, winner: null });
  });

  it("2回続けて届いても、1問しか進まない", () => {
    const once = next(buzz(initialBuzzerState, alice, 1), 1);
    expect(next(once, 1)).toBe(once);
    // すぐに次の人が押した後でも、前の「次へ」では消えない
    const buzzed = buzz(once, bob, 2);
    expect(next(buzzed, 1)).toBe(buzzed);
  });

  it("誰も押していなければ進まない", () => {
    expect(next(initialBuzzerState, 1)).toBe(initialBuzzerState);
  });
});

describe("parseBuzzerMessage", () => {
  it("正しい形だけを受け付ける", () => {
    expect(parseBuzzerMessage('{"type":"buzz","round":1}')).toEqual({
      type: "buzz",
      round: 1,
    });
    for (const text of [
      "",
      "null",
      "[]",
      '{"type":"win","round":1}',
      '{"type":"buzz"}',
      '{"type":"buzz","round":"1"}',
    ]) {
      expect(parseBuzzerMessage(text)).toBeNull();
    }
  });
});
