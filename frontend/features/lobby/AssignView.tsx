import { useState } from "react";
import type { LobbyClientMessage, LobbyState } from "../../../shared/lobby";

type Props = {
  lobby: LobbyState;
  connectedIds: string[];
  playerId: string;
  send: (message: LobbyClientMessage) => void;
};

/** Host が出題者を選ぶ画面 */
export function AssignView({ lobby, connectedIds, playerId, send }: Props) {
  const [selectedId, setSelectedId] = useState(lobby.questionerId);

  if (lobby.hostId !== playerId) {
    return <p className="message">Host が役割を決めています…</p>;
  }

  // 選んだ後に抜けた人は、選ばれていないものとして扱う
  const selected = lobby.members.find((m) => m.id === selectedId);

  return (
    <section className="stack">
      <fieldset>
        <legend>出題者を1人選んでください。ほかの人は回答者になります。</legend>
        {lobby.members.map((member) => (
          <label key={member.id} className="choice">
            <input
              type="radio"
              name="questioner"
              checked={member.id === selected?.id}
              onChange={() => setSelectedId(member.id)}
            />
            <span>{member.name}</span>
            {member.id === playerId && <span className="tag">あなた</span>}
            {!connectedIds.includes(member.id) && (
              <span className="tag">不在</span>
            )}
          </label>
        ))}
      </fieldset>
      <button
        type="button"
        className="primary-button"
        disabled={selected === undefined}
        onClick={() => {
          if (selected !== undefined) {
            send({ type: "assign", questionerId: selected.id });
          }
        }}
      >
        出題を始める
      </button>
    </section>
  );
}
