const CHARACTERS = "abcdefghijklmnopqrstuvwxyz0123456789";

/** 英小文字と数字だけの、でたらめな ID を作る */
export function randomId(length: number): string {
  const values = crypto.getRandomValues(new Uint32Array(length));
  return Array.from(values, (v) => CHARACTERS[v % CHARACTERS.length]).join("");
}
