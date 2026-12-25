"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { Suspense, useState, type FormEvent } from "react";
import type { Player } from "../../../shared/buzzer";
import { BuzzerButton } from "../../features/buzzer/BuzzerButton";
import { randomId } from "../../lib/randomId";

const PLAYER_ID_KEY = "playerId";

/** 同じタブで開き直しても同じ人として扱う。タブが違えば別の人になる */
function loadPlayerId(): string {
  const saved = sessionStorage.getItem(PLAYER_ID_KEY);
  if (saved !== null) return saved;
  const id = randomId(16);
  sessionStorage.setItem(PLAYER_ID_KEY, id);
  return id;
}

function Room() {
  const roomId = useSearchParams().get("id") ?? "";
  const [name, setName] = useState("");
  const [player, setPlayer] = useState<Player | null>(null);

  if (!/^[a-z0-9]{6}$/.test(roomId)) {
    return (
      <>
        <p>部屋が見つかりません。URL を確かめてください。</p>
        <Link href="/">入口へ戻る</Link>
      </>
    );
  }

  if (player !== null) return <BuzzerButton roomId={roomId} player={player} />;

  function join(event: FormEvent) {
    event.preventDefault();
    const trimmed = name.trim();
    if (trimmed !== "") setPlayer({ id: loadPlayerId(), name: trimmed });
  }

  return (
    <form onSubmit={join}>
      <h1>部屋 {roomId}</h1>
      <label htmlFor="name">名前（20字まで）</label>
      <input
        id="name"
        value={name}
        onChange={(event) => setName(event.target.value)}
        maxLength={20}
        autoComplete="nickname"
        required
      />
      <button type="submit" className="primary-button">
        部屋に入る
      </button>
    </form>
  );
}

export default function RoomPage() {
  // URL の ?id= はブラウザで開くまで分からないので、Suspense で囲む必要がある
  return (
    <Suspense>
      <Room />
    </Suspense>
  );
}
