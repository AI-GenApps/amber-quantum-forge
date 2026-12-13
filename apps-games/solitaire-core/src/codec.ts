import { MOVE_KINDS, type Move } from "./types";

const ALPHABET = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_";
const WIDTH = 3;

export const encodeMove = (m: Move): string => {
  const kind = MOVE_KINDS.indexOf(m.kind);
  const packed = (kind << 12) | ((m.from & 15) << 8) | ((m.to & 15) << 4) | (m.count & 15);
  return (
    (ALPHABET[(packed >> 12) & 63] as string) +
    (ALPHABET[(packed >> 6) & 63] as string) +
    (ALPHABET[packed & 63] as string)
  );
};

export const encodeMoves = (moves: readonly Move[]): string => moves.map(encodeMove).join("");

export type DecodeResult =
  | { readonly ok: true; readonly moves: Move[] }
  | { readonly ok: false; readonly index: number };

export const decodeMoves = (text: string): DecodeResult => {
  if (text.length % WIDTH !== 0) return { ok: false, index: Math.floor(text.length / WIDTH) };
  const moves: Move[] = [];
  for (let at = 0; at < text.length; at += WIDTH) {
    let packed = 0;
    for (let i = 0; i < WIDTH; i++) {
      const digit = ALPHABET.indexOf(text[at + i] as string);
      if (digit < 0) return { ok: false, index: at / WIDTH };
      packed = (packed << 6) | digit;
    }
    const kind = MOVE_KINDS[(packed >> 12) & 15];
    if (kind === undefined || packed >> 16 !== 0) return { ok: false, index: at / WIDTH };
    moves.push({ kind, from: (packed >> 8) & 15, to: (packed >> 4) & 15, count: packed & 15 });
  }
  return { ok: true, moves };
};
