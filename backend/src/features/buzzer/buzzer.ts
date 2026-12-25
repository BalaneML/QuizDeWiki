import type {
  BuzzerClientMessage,
  BuzzerState,
  Player,
} from "../../../../shared/buzzer";

export const initialBuzzerState: BuzzerState = { round: 1, winner: null };

/** 押した人に解答権を渡す。先に押した人がいるか、前の問題の分なら何も変えない。 */
export function buzz(
  state: BuzzerState,
  player: Player,
  round: number,
): BuzzerState {
  if (state.winner !== null || round !== state.round) return state;
  return { ...state, winner: player };
}

/** 次の問題へ進む。誰も押していないか、すでに進んだ後なら何も変えない。 */
export function next(state: BuzzerState, round: number): BuzzerState {
  if (state.winner === null || round !== state.round) return state;
  return { round: state.round + 1, winner: null };
}

/** 届いた文字列を検査する。早押しのメッセージでなければ null を返す。 */
export function parseBuzzerMessage(text: string): BuzzerClientMessage | null {
  let data: unknown;
  try {
    data = JSON.parse(text);
  } catch {
    return null;
  }
  if (typeof data !== "object" || data === null) return null;
  const { type, round } = data as Record<string, unknown>;
  if (type !== "buzz" && type !== "next") return null;
  if (typeof round !== "number") return null;
  return { type, round };
}
