import type { Player } from "../../../shared/room";

type Props = {
  scores: Record<string, number>;
  restingIds: string[];
  members: Player[];
  connectedIds: string[];
  playerId: string;
  /** 光らせて目立たせる人 */
  highlightedId: string | null;
  questionerId: string | null;
  /** 渡したときだけ、得点を直すボタンを出す */
  onAdjust?: (playerId: string, delta: 1 | -1) => void;
};

export function ScoreBoard({
  scores,
  restingIds,
  members,
  connectedIds,
  playerId,
  highlightedId,
  questionerId,
  onAdjust,
}: Props) {
  return (
    <section>
      <h2>得点</h2>
      <ul className="members">
        {members.map(({ id, name }) => (
          <li key={id} data-highlighted={id === highlightedId || undefined}>
            <span>{name}</span>
            {id === playerId && <span className="tag">あなた</span>}
            {id === highlightedId && <span className="tag">解答中</span>}
            {id === questionerId && <span className="tag">出題者</span>}
            {restingIds.includes(id) && <span className="tag">休み</span>}
            {!connectedIds.includes(id) && <span className="tag">不在</span>}
            <span className="score">
              {onAdjust !== undefined && (
                <button
                  type="button"
                  aria-label={`${name} さんの得点を1減らす`}
                  onClick={() => onAdjust(id, -1)}
                >
                  −
                </button>
              )}
              <strong>{scores[id]}</strong>
              {onAdjust !== undefined && (
                <button
                  type="button"
                  aria-label={`${name} さんの得点を1増やす`}
                  onClick={() => onAdjust(id, 1)}
                >
                  ＋
                </button>
              )}
            </span>
          </li>
        ))}
      </ul>
    </section>
  );
}
