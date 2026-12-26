import { useEffect, useState } from "react";
import type { QuizState } from "../../../shared/quiz";

/** 誰かが押してからの秒数。押す前も行の高さを保ち、判定のボタンの位置が動かないようにする */
export function AnswerTimer({ quiz }: { quiz: QuizState }) {
  return (
    <p className="answer-timer" role="timer">
      {quiz.answererId !== null && <Seconds key={quiz.turn} />}
    </p>
  );
}

/** 画面に出てからの秒数。端末の時計がずれていてもよいように、サーバーの時刻は使わない */
function Seconds() {
  const [startedAt] = useState(Date.now);
  const [now, setNow] = useState(startedAt);

  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), 100);
    return () => clearInterval(timer);
  }, []);

  return `${Math.floor((now - startedAt) / 1000)} 秒`;
}
