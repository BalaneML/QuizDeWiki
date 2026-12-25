"use client";

import { useRouter } from "next/navigation";
import { randomId } from "../lib/randomId";

export default function HomePage() {
  const router = useRouter();

  return (
    <>
      <h1>QuizDeWiki</h1>
      <p>部屋を作り、開いたページの URL を友人に送ってください。</p>
      <button
        type="button"
        className="primary-button"
        onClick={() => router.push(`/room?id=${randomId(6)}`)}
      >
        部屋を作る
      </button>
    </>
  );
}
