import { describe, expect, it } from "vitest";
import { lookupBook, plyOf, selectBookMove } from "../src/ai/book";
import { BOOK_FULL, getPersona, PERSONAS, type PersonaId } from "../src/ai/personas";
import { BOOK_LINES, bookLinesFor, PERSONA_BOOKS, personaBook } from "../src/content/books";
import { createGame } from "../src/game";
import { legalMoves } from "../src/movegen";
import { mulberry32 } from "../src/rng";
import { sameMove } from "../src/types";

const tokens = (line: string): string[] =>
  line
    .split(/\s+/)
    .map((token) => token.replace(/^\d+\.+/, ""))
    .filter((token) => token !== "");

const IDS = PERSONAS.map((persona) => persona.id);

describe("opening book data", () => {
  it("holds exactly the 20 lines W1 to W8 and B1 to B12", () => {
    expect(BOOK_LINES.map((line) => line.id)).toEqual([
      ...Array.from({ length: 8 }, (_, i) => `W${i + 1}`),
      ...Array.from({ length: 12 }, (_, i) => `B${i + 1}`),
    ]);
  });

  it("replays every line legally from the start position", () => {
    for (const line of BOOK_LINES) {
      const game = createGame();
      for (const san of tokens(line.san)) {
        const result = game.play(san);
        expect({ id: line.id, san, ok: result.ok }).toEqual({ id: line.id, san, ok: true });
      }
    }
  });

  it("gives every line a unique name and at least ten plies", () => {
    expect(new Set(BOOK_LINES.map((line) => line.name)).size).toBe(20);
    for (const line of BOOK_LINES) expect(tokens(line.san).length).toBeGreaterThanOrEqual(10);
  });
});

describe("persona repertoires", () => {
  const expected: Record<PersonaId, string[]> = {
    pip: ["W1", "W3", "B7", "B8"],
    odette: ["W1", "W3", "B7", "B8", "W4", "W7", "B2", "B10"],
    ravi: ["W1", "W3", "B7", "B8", "W4", "W7", "B2", "B10", "W2", "W5", "B3", "B5", "B9"],
    ingrid: [
      "W1",
      "W3",
      "B7",
      "B8",
      "W4",
      "W7",
      "B2",
      "B10",
      "W2",
      "W5",
      "B3",
      "B5",
      "B9",
      "W6",
      "W8",
      "B4",
      "B6",
      "B11",
    ],
    cordelia: BOOK_LINES.map((line) => line.id),
  };

  it.each(IDS)("%s has the repertoire from the plan", (id) => {
    expect([...PERSONA_BOOKS[id]].sort()).toEqual([...expected[id]].sort());
    expect(bookLinesFor(id).length).toBe(expected[id].length);
  });

  it("grows from Pip's four lines to all twenty lines for Cordelia", () => {
    expect(IDS.map((id) => PERSONA_BOOKS[id].length)).toEqual([4, 8, 13, 18, 20]);
  });

  it("matches the book plies of the persona table", () => {
    expect(IDS.map((id) => getPersona(id).bookPlies)).toEqual([4, 6, 8, 10, BOOK_FULL]);
  });
});

describe("book trie", () => {
  it.each(IDS)("%s answers every prefix of every own line", (id) => {
    const book = personaBook(id);
    for (const line of bookLinesFor(id)) {
      const game = createGame();
      for (const san of tokens(line.san)) {
        const position = game.position();
        const played = game.play(san);
        if (!played.ok) throw new Error(`${line.id} ${san}`);
        const offered = lookupBook(book, position, BOOK_FULL);
        expect({
          id: line.id,
          san,
          offered: offered.some((m) => sameMove(m, played.entry.move)),
        }).toEqual({
          id: line.id,
          san,
          offered: true,
        });
      }
    }
  });

  it("only offers legal moves", () => {
    const book = personaBook("cordelia");
    for (const line of BOOK_LINES) {
      const game = createGame();
      for (const san of tokens(line.san)) {
        const position = game.position();
        const legal = legalMoves(position);
        for (const move of lookupBook(book, position, BOOK_FULL)) {
          expect(legal.some((candidate) => sameMove(candidate, move))).toBe(true);
        }
        game.play(san);
      }
    }
  });

  it("stops offering moves once the persona's book plies are used up", () => {
    for (const persona of PERSONAS) {
      if (persona.bookPlies >= BOOK_FULL) continue;
      const book = personaBook(persona.id);
      const game = createGame();
      for (const san of tokens(BOOK_LINES[0]?.san ?? "")) {
        const position = game.position();
        const offered = lookupBook(book, position, persona.bookPlies);
        if (plyOf(position) >= persona.bookPlies) expect(offered).toEqual([]);
        game.play(san);
      }
    }
  });

  it("picks the same move for the same seed and a legal move always", () => {
    const book = personaBook("cordelia");
    const position = createGame().position();
    const first = selectBookMove(book, position, BOOK_FULL, mulberry32(7));
    const second = selectBookMove(book, position, BOOK_FULL, mulberry32(7));
    expect(first).toEqual(second);
    expect(legalMoves(position).some((move) => first && sameMove(move, first))).toBe(true);
  });

  it("leaves a position outside the book unanswered", () => {
    const game = createGame();
    for (const san of ["a3", "a6"]) game.play(san);
    expect(lookupBook(personaBook("cordelia"), game.position(), BOOK_FULL)).toEqual([]);
  });
});
