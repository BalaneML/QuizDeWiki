import { useState, type FormEvent } from "react";
import type { QuizSettings, WrongRule } from "../../../shared/quiz";

const WRONG_RULES: { value: WrongRule; label: string }[] = [
  { value: "untilNextWrong", label: "次の人が誤答するまで休み" },
  { value: "none", label: "休みなし" },
  { value: "untilNextRound", label: "その問題の間は休み" },
];

type Props = {
  settings: QuizSettings;
  disabled: boolean;
  onSave: (settings: QuizSettings) => void;
};

export function SettingsForm({ settings, disabled, onSave }: Props) {
  const [wrongRule, setWrongRule] = useState(settings.wrongRule);
  // 入力の途中の「-」や空欄も持てるように、文字のまま持つ
  const [correctPoints, setCorrectPoints] = useState(
    String(settings.correctPoints),
  );
  const [wrongPoints, setWrongPoints] = useState(String(settings.wrongPoints));

  const isSaved =
    wrongRule === settings.wrongRule &&
    correctPoints === String(settings.correctPoints) &&
    wrongPoints === String(settings.wrongPoints);

  function save(event: FormEvent) {
    event.preventDefault();
    onSave({
      wrongRule,
      correctPoints: Number(correctPoints),
      wrongPoints: Number(wrongPoints),
    });
  }

  return (
    <form onSubmit={save}>
      <label htmlFor="wrong-rule">誤答した人</label>
      <select
        id="wrong-rule"
        value={wrongRule}
        onChange={(event) => setWrongRule(event.target.value as WrongRule)}
      >
        {WRONG_RULES.map(({ value, label }) => (
          <option key={value} value={value}>
            {label}
          </option>
        ))}
      </select>
      <label htmlFor="correct-points">正解の点（0〜100）</label>
      <input
        id="correct-points"
        type="number"
        min={0}
        max={100}
        value={correctPoints}
        onChange={(event) => setCorrectPoints(event.target.value)}
        required
      />
      <label htmlFor="wrong-points">誤答の点（-100〜0）</label>
      <input
        id="wrong-points"
        type="number"
        min={-100}
        max={0}
        value={wrongPoints}
        onChange={(event) => setWrongPoints(event.target.value)}
        required
      />
      <button
        type="submit"
        className="secondary-button"
        disabled={disabled || isSaved}
      >
        {isSaved ? "設定は反映済み" : "次の判定から反映する"}
      </button>
    </form>
  );
}
