import { useEffect, useState } from "react";
import type { QuizClientMessage, QuizState } from "../../../shared/quiz";
import type { Player } from "../../../shared/room";
import { playSound } from "./sound";

type Props = {
  quiz: QuizState;
  members: Player[];
  playerId: string;
  connected: boolean;
  /** 送れたら true */
  send: (message: QuizClientMessage) => boolean;
};

/** 回答者の画面。早押しボタンを出す */
export function AnswererView({
  quiz,
  members,
  playerId,
  connected,
  send,
}: Props) {
  const { turn, round, answererId, restingIds } = quiz;
  const [pressedTurn, setPressedTurn] = useState<number | null>(null);

  useEffect(() => {
    // 切れる直前に押した分は届いていないかもしれないので、押し直せるようにする
    if (!connected) setPressedTurn(null);
  }, [connected]);

  const isMine = answererId === playerId;
  const isResting = restingIds.includes(playerId);
  const waiting = answererId === null && pressedTurn === turn;
  const disabled = !connected || answererId !== null || isResting;

  let message = "分かったら押す";
  if (isResting) message = "誤答したので休み";
  if (waiting) message = "判定中…";
  if (answererId !== null) {
    const answerer = members.find((m) => m.id === answererId);
    message = isMine ? "あなたに解答権！" : `${answerer?.name} さんに解答権`;
  }

  function buzz() {
    if (disabled || waiting) return;
    if (!send({ type: "buzz", turn })) return;
    playSound("buzz");
    setPressedTurn(turn);
  }

  return (
    <section className="buzzer">
      <p className="round">第 {round} 問</p>
      <p className="message" role="status">
        {message}
      </p>
      <button
        type="button"
        className="buzzer-button"
        data-result={
          answererId === null ? undefined : isMine ? "mine" : "other"
        }
        data-waiting={waiting || undefined}
        disabled={disabled}
        // 指が触れた瞬間に送る。onClick は離したときに動くので、キーボード（detail が 0）だけに使う
        onPointerDown={buzz}
        onClick={(event) => {
          if (event.detail === 0) buzz();
        }}
      >
        押す
      </button>
    </section>
  );
}
