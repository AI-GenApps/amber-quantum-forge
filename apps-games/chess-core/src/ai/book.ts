import { createPosition, toFen } from "../fen";
import { legalMoves } from "../movegen";
import { makeMove } from "../position";
import type { Rng } from "../rng";
import { parseSan } from "../san";
import { BLACK, type Move, type Position, sameMove } from "../types";

export interface Book {
  readonly entries: ReadonlyMap<string, readonly Move[]>;
  readonly lineCount: number;
}

export interface BookLineError {
  readonly line: number;
  readonly ply: number;
  readonly san: string;
}

export type BookResult =
  | { readonly ok: true; readonly book: Book }
  | { readonly ok: false; readonly error: BookLineError };

export const BOOK_FIXTURE_LINES: readonly string[] = [
  "1.e4 e5 2.Nf3 Nc6 3.Bc4 Bc5 4.c3 Nf6",
  "1.d4 d5 2.c4 e6 3.Nc3 Nf6 4.Bg5 Be7",
  "1.e4 c5 2.Nf3 d6 3.d4 cxd4 4.Nxd4 Nf6",
];

export const bookKey = (position: Position): string =>
  toFen(position).split(" ").slice(0, 4).join(" ");

export const plyOf = (position: Position): number =>
  (position.fullmove - 1) * 2 + (position.turn === BLACK ? 1 : 0);

const tokens = (line: string): string[] =>
  line
    .split(/\s+/)
    .map((token) => token.replace(/^\d+\.+/, ""))
    .filter((token) => token !== "");

export const buildBook = (lines: readonly string[]): BookResult => {
  const entries = new Map<string, Move[]>();
  for (const [lineIndex, line] of lines.entries()) {
    const position = createPosition();
    for (const [ply, san] of tokens(line).entries()) {
      const parsed = parseSan(position, san);
      if (!parsed.ok) return { ok: false, error: { line: lineIndex, ply, san } };
      const key = bookKey(position);
      const known = entries.get(key) ?? [];
      if (!known.some((move) => sameMove(move, parsed.move))) known.push(parsed.move);
      entries.set(key, known);
      makeMove(position, parsed.move);
    }
  }
  return { ok: true, book: { entries, lineCount: lines.length } };
};

export const lookupBook = (book: Book, position: Position, bookPlies: number): readonly Move[] => {
  if (plyOf(position) >= bookPlies) return [];
  const candidates = book.entries.get(bookKey(position)) ?? [];
  if (candidates.length === 0) return candidates;
  const legal = legalMoves(position);
  return candidates.filter((move) => legal.some((other) => sameMove(other, move)));
};

export const selectBookMove = (
  book: Book,
  position: Position,
  bookPlies: number,
  rng: Rng,
): Move | null => {
  const candidates = lookupBook(book, position, bookPlies);
  if (candidates.length === 0) return null;
  const chosen = candidates[Math.floor(rng() * candidates.length)];
  if (!chosen) return null;
  const legal = legalMoves(position).find((move) => sameMove(move, chosen));
  return legal ?? null;
};
