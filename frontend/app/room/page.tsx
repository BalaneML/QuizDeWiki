"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { Suspense, useState, type FormEvent } from "react";
import type { Player } from "../../../shared/room";
import { AssignView } from "../../features/lobby/AssignView";
import { RoomMenu } from "../../features/lobby/RoomMenu";
import { WaitingView } from "../../features/lobby/WaitingView";
import { AnswererView } from "../../features/quiz/AnswererView";
import { useJudgeSound, useSoundUnlock } from "../../features/quiz/sound";
import { QuestionerView } from "../../features/quiz/QuestionerView";
import { ScoreBoard } from "../../features/quiz/ScoreBoard";
import {
  loadPlayerId,
  loadPlayerName,
  savePlayerName,
} from "../../lib/playerSession";
import { useRoom } from "./useRoom";

function savedPlayer(): Player | null {
  const name = loadPlayerName();
  return name === "" ? null : { id: loadPlayerId(), name };
}

function RoomEntrance() {
  const roomId = useSearchParams().get("id") ?? "";
  useSoundUnlock();
  const [name, setName] = useState("");
  // 入口で名前を入れた人と、開き直した人には、もう一度聞かない
  const [player, setPlayer] = useState(savedPlayer);

  if (!/^[a-z0-9]{6}$/.test(roomId)) return <RoomNotFound />;
  if (player !== null) {
    return <Room roomId={roomId} player={player} onRename={changeName} />;
  }

  function enter(event: FormEvent) {
    event.preventDefault();
    if (name.trim() !== "") changeName(name.trim());
  }

  /** 部屋にいる間に変えると、新しい名前でつなぎ直す。ID は同じなので、得点と役割は残る */
  function changeName(newName: string) {
    savePlayerName(newName);
    setPlayer(savedPlayer());
  }

  return (
    <form onSubmit={enter}>
      <h1>部屋 {roomId}</h1>
      <label htmlFor="name">あなたの名前（20字まで）</label>
      <input
        id="name"
        value={name}
        onChange={(event) => setName(event.target.value)}
        maxLength={20}
        autoComplete="nickname"
        required
      />
      <button type="submit" className="primary-button">
        入る
      </button>
    </form>
  );
}

function RoomNotFound() {
  return (
    <>
      <p role="status">部屋が見つからないか、終了しました。</p>
      <Link href="/">入口へ戻る</Link>
    </>
  );
}

type RoomProps = {
  roomId: string;
  player: Player;
  onRename: (name: string) => void;
};

function Room({ roomId, player, onRename }: RoomProps) {
  const router = useRouter();
  const { connected, closed, view, send } = useRoom(roomId, player);
  useJudgeSound(view?.quiz ?? null);

  if (closed) return <RoomNotFound />;
  if (view === null) return <p className="message">接続しています…</p>;

  const { lobby, quiz, connectedIds } = view;
  const { members } = lobby;
  const isQuestioner = lobby.questionerId === player.id;
  const lobbyProps = { lobby, connectedIds, playerId: player.id, send };
  const quizProps = { quiz, members, connected, send };

  return (
    <>
      <header className="room-header">
        <h1>{lobby.roomName}</h1>
        <p>ID：{roomId}</p>
      </header>
      {!connected && (
        <p role="alert">接続が切れました。つなぎ直しています…</p>
      )}

      {lobby.phase === "waiting" && (
        <WaitingView {...lobbyProps} roomId={roomId} />
      )}
      {lobby.phase === "assigning" && <AssignView {...lobbyProps} />}
      {lobby.phase === "playing" &&
        (isQuestioner ? (
          <QuestionerView {...quizProps} />
        ) : (
          <AnswererView {...quizProps} playerId={player.id} />
        ))}
      {lobby.phase !== "waiting" && (
        <ScoreBoard
          scores={quiz.scores}
          restingIds={quiz.restingIds}
          members={members}
          connectedIds={connectedIds}
          playerId={player.id}
          highlightedId={lobby.phase === "playing" ? quiz.answererId : null}
          questionerId={lobby.phase === "playing" ? lobby.questionerId : null}
          onAdjust={
            lobby.phase === "playing" && isQuestioner
              ? (playerId, delta) =>
                  send({ type: "adjustScore", playerId, delta })
              : undefined
          }
        />
      )}

      <RoomMenu
        {...lobbyProps}
        onRename={onRename}
        onExit={() => router.push("/")}
      />
    </>
  );
}

export default function RoomPage() {
  // URL の ?id= はブラウザで開くまで分からないので、Suspense で囲む必要がある
  return (
    <Suspense>
      <RoomEntrance />
    </Suspense>
  );
}
