import { useEffect, useState } from "react";
import { hasSound, playSound, type SoundName } from "./sound";

const FUN_SOUNDS: { name: SoundName; label: string }[] = [
  { name: "local/faaah", label: "FAAAH" },
  { name: "local/boom", label: "boom" },
];

/** 出題者の端末だけで鳴らす、おもしろボタン。音のファイルが無い公開版では何も出さない */
export function FunButtons() {
  const [available, setAvailable] = useState<typeof FUN_SOUNDS>([]);

  useEffect(() => {
    let active = true;
    void Promise.all(FUN_SOUNDS.map(({ name }) => hasSound(name))).then(
      (found) => {
        if (active) setAvailable(FUN_SOUNDS.filter((_, i) => found[i]));
      },
    );
    return () => {
      active = false;
    };
  }, []);

  if (available.length === 0) return null;

  return (
    <details>
      <summary>おもしろボタン</summary>
      <div className="fun-buttons">
        {available.map(({ name, label }) => (
          <button
            key={name}
            type="button"
            // 連打に遅れないよう、触れた瞬間に鳴らす。onClick はキーボード（detail が 0）だけに使う
            onPointerDown={() => playSound(name)}
            onClick={(event) => {
              if (event.detail === 0) playSound(name);
            }}
          >
            {label}
          </button>
        ))}
      </div>
    </details>
  );
}
