"use client";

import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import { useSoundUnlock } from "../features/quiz/sound";
import { loadPlayerName, savePlayerName } from "../lib/playerSession";
import { randomId } from "../lib/randomId";

type Mode = "choose" | "create" | "enter";

export default function HomePage() {
  const router = useRouter();
  useSoundUnlock();
  const [mode, setMode] = useState<Mode>("choose");
  const [name, setName] = useState("");
  const [roomName, setRoomName] = useState("");
  const [roomId, setRoomId] = useState("");
  const [creating, setCreating] = useState(false);
  const [error, setError] = useState("");

  function choose(next: Mode) {
    setName(loadPlayerName());
    setError("");
    setMode(next);
  }

  async function create(event: FormEvent) {
    event.preventDefault();
    if (name.trim() === "" || roomName.trim() === "") return;
    const id = randomId(6);
    setCreating(true);
    const created = await fetch(`/api/rooms/${id}`, {
      method: "POST",
      body: roomName,
    }).then(
      (response) => response.ok,
      () => false,
    );
    setCreating(false);
    if (created) open(id);
    else setError("部屋を作れませんでした。もう一度押してください。");
  }

  function enter(event: FormEvent) {
    event.preventDefault();
    if (name.trim() !== "") open(roomId);
  }

  function open(id: string) {
    savePlayerName(name.trim());
    router.push(`/room?id=${id}`);
  }

  if (mode === "choose") {
    return (
      <>
        <h1>QuizDeWiki</h1>
        <p>出題者が問題を読み上げて遊ぶ、早押しクイズです。</p>
        <button
          type="button"
          className="primary-button"
          onClick={() => choose("create")}
        >
          部屋を作る
        </button>
        <button
          type="button"
          className="secondary-button"
          onClick={() => choose("enter")}
        >
          部屋に入る
        </button>
        <p className="credit">
          効果音：
          <a href="https://otologic.jp/">OtoLogic</a>、
          <a href="https://soundeffect-lab.info/">効果音ラボ</a>
        </p>
      </>
    );
  }

  return (
    <form onSubmit={mode === "create" ? create : enter}>
      <h1>{mode === "create" ? "部屋を作る" : "部屋に入る"}</h1>
      <label htmlFor="name">あなたの名前（20字まで）</label>
      <input
        id="name"
        value={name}
        onChange={(event) => setName(event.target.value)}
        maxLength={20}
        autoComplete="nickname"
        required
      />
      {mode === "create" ? (
        <>
          <label htmlFor="room-name">部屋の名前（20字まで）</label>
          <input
            id="room-name"
            value={roomName}
            onChange={(event) => setRoomName(event.target.value)}
            maxLength={20}
            autoComplete="off"
            required
          />
        </>
      ) : (
        <>
          <label htmlFor="room-id">部屋の ID（英数字6字）</label>
          <input
            id="room-id"
            value={roomId}
            onChange={(event) =>
              setRoomId(event.target.value.trim().toLowerCase())
            }
            pattern="[a-z0-9]{6}"
            title="英数字6字"
            autoCapitalize="none"
            autoComplete="off"
            required
          />
        </>
      )}
      <button type="submit" className="primary-button" disabled={creating}>
        {mode === "create" ? "作る" : "入る"}
      </button>
      <button
        type="button"
        className="secondary-button"
        onClick={() => choose("choose")}
      >
        戻る
      </button>
      {error !== "" && <p role="alert">{error}</p>}
    </form>
  );
}
