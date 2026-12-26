import { useEffect, useRef } from "react";
import type { QuizState } from "../../../shared/quiz";

/** public/sounds/ の中のファイル名。local/ は公開版に入れない音 */
const SOUND_NAMES = [
  "buzz",
  "correct",
  "wrong",
  "local/faaah",
  "local/boom",
] as const;
export type SoundName = (typeof SOUND_NAMES)[number];

/** 音の始まりとみなす大きさ。これより小さい部分は無音として飛ばす */
const SILENCE_LEVEL = 0.01;

let context: AudioContext | null = null;
/** 読み込みが済んだ音だけが入る */
const sounds = new Map<SoundName, { buffer: AudioBuffer; start: number }>();

function unlock() {
  if (context === null) {
    context = new AudioContext();
    for (const name of SOUND_NAMES) void load(context, name);
  }
  // 画面を消して戻ったあとも止まっていることがあるので、触れるたびに確かめる
  if (context.state !== "running") void context.resume();
}

function soundUrl(name: SoundName): string {
  return `/sounds/${name}.mp3`;
}

/** 音のファイルが置いてあれば true */
export async function hasSound(name: SoundName): Promise<boolean> {
  try {
    return (await fetch(soundUrl(name), { method: "HEAD" })).ok;
  } catch {
    return false;
  }
}

/** 音のファイルは git に入れていないので、無ければその音だけ鳴らさない */
async function load(audio: AudioContext, name: SoundName): Promise<void> {
  try {
    const response = await fetch(soundUrl(name));
    if (!response.ok) return;
    const buffer = await audio.decodeAudioData(await response.arrayBuffer());
    sounds.set(name, { buffer, start: findStart(buffer) });
  } catch {
    // 音が無くても遊べるので、何もしない
  }
}

/** 押した瞬間に聞こえるように、頭の無音が終わる秒数を調べる */
function findStart(buffer: AudioBuffer): number {
  const index = buffer
    .getChannelData(0)
    .findIndex((sample) => Math.abs(sample) > SILENCE_LEVEL);
  return Math.max(index, 0) / buffer.sampleRate;
}

/** この端末で鳴らす。続けて呼ぶと、前の音を止めずに重ねて鳴らす */
export function playSound(name: SoundName): void {
  const sound = sounds.get(name);
  // 止まっている間に鳴らすと、動き出したときに遅れて聞こえてしまう
  if (context === null || context.state !== "running" || !sound) return;
  const source = context.createBufferSource();
  source.buffer = sound.buffer;
  source.connect(context.destination);
  source.start(0, sound.start);
}

/** スマホでは画面に触れるまで音を出せないので、触れたときに音の準備をする */
export function useSoundUnlock(): void {
  useEffect(() => {
    window.addEventListener("pointerup", unlock);
    window.addEventListener("click", unlock);
    return () => {
      window.removeEventListener("pointerup", unlock);
      window.removeEventListener("click", unlock);
    };
  }, []);
}

/** 新しい判定が届いたら、○と×の音を鳴らす。△では鳴らさない */
export function useJudgeSound(quiz: QuizState | null): void {
  /** 最後に見た判定の番号。まだ状態が届いていなければ undefined */
  const seenTurn = useRef<number | null | undefined>(undefined);

  useEffect(() => {
    if (quiz === null) return;
    const turn = quiz.undo?.turn ?? null;
    // 部屋に入る前の判定では鳴らさない
    const isNew =
      seenTurn.current !== undefined &&
      turn !== null &&
      turn !== seenTurn.current;
    seenTurn.current = turn;
    if (!isNew) return;
    if (quiz.undo?.result === "correct") playSound("correct");
    if (quiz.undo?.result === "wrong") playSound("wrong");
  }, [quiz]);
}
