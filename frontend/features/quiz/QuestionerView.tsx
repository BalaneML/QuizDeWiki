import type {
  JudgeResult,
  QuizClientMessage,
  QuizState,
} from "../../../shared/quiz";
import type { Player } from "../../../shared/room";
import { AnswerTimer } from "./AnswerTimer";
import { FunButtons } from "./FunButtons";
import { SettingsForm } from "./SettingsForm";

type Props = {
  quiz: QuizState;
  members: Player[];
  connected: boolean;
  send: (message: QuizClientMessage) => void;
};

/** 出題者の画面。判定と設定の操作を出す */
export function QuestionerView({ quiz, members, connected, send }: Props) {
  const { turn, round, answererId, restingIds, undo, settings } = quiz;
  const answerer = members.find((m) => m.id === answererId);
  const judge = (result: JudgeResult) => send({ type: "judge", turn, result });

  function reset() {
    if (window.confirm("全員を0点にして、第1問からやり直しますか？")) {
      send({ type: "reset", turn });
    }
  }

  return (
    <section className="stack">
      <p className="round">第 {round} 問（あなたが出題者）</p>
      <p className="message" role="status">
        {answerer === undefined
          ? "問題を読んでください"
          : `${answerer.name} さんが解答中`}
      </p>
      <AnswerTimer quiz={quiz} />
      <div className="judge-buttons">
        <button
          type="button"
          data-result="correct"
          disabled={!connected || answerer === undefined}
          onClick={() => judge("correct")}
        >
          ○<small>正解</small>
        </button>
        <button
          type="button"
          data-result="wrong"
          disabled={!connected || answerer === undefined}
          onClick={() => judge("wrong")}
        >
          ×<small>誤答</small>
        </button>
        <button
          type="button"
          data-result="pass"
          disabled={!connected}
          onClick={() => judge("pass")}
        >
          △<small>正解なしで次へ</small>
        </button>
      </div>
      <button
        type="button"
        className="secondary-button"
        disabled={!connected || answererId !== null || undo === null}
        onClick={() => send({ type: "undo", turn })}
      >
        直前の判定を取り消す
      </button>
      <button
        type="button"
        className="secondary-button"
        disabled={
          !connected || answererId !== null || restingIds.length === 0
        }
        onClick={() => send({ type: "clearResting", turn })}
      >
        解答権リセット
        {restingIds.length > 0 && `（休みの${restingIds.length}人を戻す）`}
      </button>
      <FunButtons />
      <details>
        <summary>設定とやり直し</summary>
        <SettingsForm
          settings={settings}
          disabled={!connected}
          onSave={(updated) => send({ type: "settings", settings: updated })}
        />
        <button
          type="button"
          className="secondary-button"
          disabled={!connected}
          onClick={reset}
        >
          最初からやり直す
        </button>
      </details>
    </section>
  );
}
