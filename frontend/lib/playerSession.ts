import { randomId } from "./randomId";

const PLAYER_ID_KEY = "playerId";
const PLAYER_NAME_KEY = "playerName";

/** 同じタブで開き直しても同じ人として扱う。タブが違えば別の人になる */
export function loadPlayerId(): string {
  const saved = sessionStorage.getItem(PLAYER_ID_KEY);
  if (saved !== null) return saved;
  const id = randomId(16);
  sessionStorage.setItem(PLAYER_ID_KEY, id);
  return id;
}

/** まだ名前を入れていなければ空文字を返す */
export function loadPlayerName(): string {
  return sessionStorage.getItem(PLAYER_NAME_KEY) ?? "";
}

export function savePlayerName(name: string): void {
  sessionStorage.setItem(PLAYER_NAME_KEY, name);
}
