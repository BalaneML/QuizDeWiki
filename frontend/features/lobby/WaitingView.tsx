import { useRef, useState } from "react";
import type { LobbyClientMessage, LobbyState } from "../../../shared/lobby";

type Props = {
  roomId: string;
  lobby: LobbyState;
  connectedIds: string[];
  playerId: string;
  send: (message: LobbyClientMessage) => void;
};

/** 人が集まるのを待つ画面 */
export function WaitingView({
  roomId,
  lobby,
  connectedIds,
  playerId,
  send,
}: Props) {
  const inviteRef = useRef<HTMLInputElement>(null);
  const [copyResult, setCopyResult] = useState<"copied" | "failed" | null>(
    null,
  );
  const [copyCount, setCopyCount] = useState(0);
  const url = `${window.location.origin}/room?id=${roomId}`;

  async function copy() {
    let copied: boolean;
    try {
      await navigator.clipboard.writeText(url);
      copied = true;
    } catch {
      // https でないと clipboard は使えないので、欄を選んでコピーする古い方法を試す
      inviteRef.current?.select();
      copied = document.execCommand("copy");
      if (copied) {
        // 選んだままだと、スマホで選択のメニューが残る
        window.getSelection()?.removeAllRanges();
        inviteRef.current?.blur();
      }
    }
    setCopyResult(copied ? "copied" : "failed");
    setCopyCount((count) => count + 1);
  }

  return (
    <section className="stack">
      <p className="room-id">{roomId}</p>
      <label htmlFor="invite">招待リンク</label>
      <input
        id="invite"
        ref={inviteRef}
        value={url}
        readOnly
        onFocus={(event) => event.target.select()}
      />
      <button type="button" className="secondary-button" onClick={copy}>
        リンクをコピー
      </button>
      <p role="status" className="copy-result">
        {copyResult !== null && (
          <span
            // 続けて押したときに、消えるまでの時間を数え直す
            key={copyCount}
            data-result={copyResult}
            // 成功の知らせだけが、CSS のアニメーションで消える
            onAnimationEnd={() => setCopyResult(null)}
          >
            {copyResult === "copied"
              ? "✓ リンクをコピーしました"
              : "コピーできませんでした。上のリンクを選んでコピーしてください"}
          </span>
        )}
      </p>

      <h2>集まった人（{lobby.members.length}人）</h2>
      <ul className="members">
        {lobby.members.map((member) => (
          <li key={member.id}>
            <span>{member.name}</span>
            {member.id === playerId && <span className="tag">あなた</span>}
            {member.id === lobby.hostId && <span className="tag">Host</span>}
            {!connectedIds.includes(member.id) && (
              <span className="tag">不在</span>
            )}
          </li>
        ))}
      </ul>

      {lobby.hostId === playerId ? (
        <button
          type="button"
          className="primary-button"
          onClick={() => send({ type: "closeEntry" })}
        >
          しめきって役割を決める
        </button>
      ) : (
        <p>Host がしめきるのを待っています…</p>
      )}
    </section>
  );
}
