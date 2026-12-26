import { useState, type FormEvent } from "react";

type Props = {
  currentName: string;
  onRename: (name: string) => void;
  onClose: () => void;
};

/** 部屋に入ったまま、自分の名前を変える */
export function RenameForm({ currentName, onRename, onClose }: Props) {
  const [name, setName] = useState(currentName);

  function save(event: FormEvent) {
    event.preventDefault();
    const trimmed = name.trim();
    if (trimmed === "") return;
    if (trimmed !== currentName) onRename(trimmed);
    onClose();
  }

  return (
    <form className="rename-form" onSubmit={save}>
      <label htmlFor="new-name">新しい名前（20字まで）</label>
      <input
        id="new-name"
        value={name}
        onChange={(event) => setName(event.target.value)}
        maxLength={20}
        autoComplete="nickname"
        autoFocus
        required
      />
      <button type="submit" className="primary-button">
        変更する
      </button>
      <button type="button" className="secondary-button" onClick={onClose}>
        やめる
      </button>
    </form>
  );
}
