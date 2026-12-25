"use client";

import type { Player } from "../../../shared/buzzer";
import { useBuzzer } from "./useBuzzer";

type Props = { roomId: string; player: Player };

export function BuzzerButton({ roomId, player }: Props) {
  const { connected, state, waiting, buzz, next } = useBuzzer(roomId, player);

  if (state === null) return <p className="message">接続しています…</p>;

  const { round, winner } = state;
  const isMine = winner?.id === player.id;

  let message = "分かったら押す";
  if (waiting) message = "判定中…";
  if (winner !== null) {
    message = isMine ? "あなたに解答権！" : `${winner.name} さんに解答権`;
  }
  if (!connected) message = "接続が切れました。つなぎ直しています…";

  return (
    <section className="buzzer">
      <p className="round">第 {round} 問</p>
      <p className="message" role="status">
        {message}
      </p>
      <button
        type="button"
        className="buzzer-button"
        data-result={winner === null ? undefined : isMine ? "mine" : "other"}
        data-waiting={waiting || undefined}
        disabled={!connected || winner !== null}
        // 指が触れた瞬間に送る。onClick は離したときに動くので、キーボード（detail が 0）だけに使う
        onPointerDown={buzz}
        onClick={(event) => {
          if (event.detail === 0) buzz();
        }}
      >
        押す
      </button>
      <button
        type="button"
        className="next-button"
        disabled={!connected || winner === null}
        onClick={next}
      >
        次へ
      </button>
    </section>
  );
}
