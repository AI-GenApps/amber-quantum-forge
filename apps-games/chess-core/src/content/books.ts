import { type Book, buildBook } from "../ai/book";
import { BOOK_FULL, getPersona, type PersonaId } from "../ai/personas";

export interface BookLine {
  readonly id: string;
  readonly name: string;
  readonly san: string;
}

export const BOOK_LINES: readonly BookLine[] = [
  { id: "W1", name: "Italian Game", san: "1.e4 e5 2.Nf3 Nc6 3.Bc4 Bc5 4.c3 Nf6 5.d3 a6" },
  { id: "W2", name: "Ruy Lopez", san: "1.e4 e5 2.Nf3 Nc6 3.Bb5 a6 4.Ba4 Nf6 5.O-O Be7" },
  {
    id: "W3",
    name: "Queen's Gambit Declined",
    san: "1.d4 d5 2.c4 e6 3.Nc3 Nf6 4.Bg5 Be7 5.e3 O-O",
  },
  { id: "W4", name: "London System", san: "1.d4 d5 2.Bf4 Nf6 3.e3 e6 4.Nf3 Bd6 5.Bg3 O-O" },
  { id: "W5", name: "English Opening", san: "1.c4 e5 2.Nc3 Nf6 3.Nf3 Nc6 4.g3 d5 5.cxd5 Nxd5" },
  {
    id: "W6",
    name: "Scotch Game",
    san: "1.e4 e5 2.Nf3 Nc6 3.d4 exd4 4.Nxd4 Nf6 5.Nxc6 bxc6 6.e5 Qe7",
  },
  { id: "W7", name: "Reti Opening", san: "1.Nf3 d5 2.g3 Nf6 3.Bg2 e6 4.O-O Be7 5.d3 O-O" },
  { id: "W8", name: "Vienna Game", san: "1.e4 e5 2.Nc3 Nf6 3.f4 d5 4.fxe5 Nxe4 5.Nf3 Be7" },
  { id: "B1", name: "Sicilian, Najdorf", san: "1.e4 c5 2.Nf3 d6 3.d4 cxd4 4.Nxd4 Nf6 5.Nc3 a6" },
  { id: "B2", name: "French Defence", san: "1.e4 e6 2.d4 d5 3.Nc3 Nf6 4.Bg5 Be7 5.e5 Nfd7" },
  { id: "B3", name: "Caro-Kann Defence", san: "1.e4 c6 2.d4 d5 3.Nc3 dxe4 4.Nxe4 Bf5 5.Ng3 Bg6" },
  { id: "B4", name: "King's Indian Defence", san: "1.d4 Nf6 2.c4 g6 3.Nc3 Bg7 4.e4 d6 5.Nf3 O-O" },
  { id: "B5", name: "Slav Defence", san: "1.d4 d5 2.c4 c6 3.Nf3 Nf6 4.Nc3 dxc4 5.a4 Bf5" },
  {
    id: "B6",
    name: "Nimzo-Indian Defence",
    san: "1.d4 Nf6 2.c4 e6 3.Nc3 Bb4 4.e3 O-O 5.Bd3 d5",
  },
  { id: "B7", name: "Petroff Defence", san: "1.e4 e5 2.Nf3 Nf6 3.Nxe5 d6 4.Nf3 Nxe4 5.d4 d5" },
  {
    id: "B8",
    name: "Scandinavian Defence",
    san: "1.e4 d5 2.exd5 Qxd5 3.Nc3 Qa5 4.d4 Nf6 5.Nf3 c6",
  },
  {
    id: "B9",
    name: "Queen's Gambit Accepted",
    san: "1.d4 d5 2.c4 dxc4 3.Nf3 Nf6 4.e3 e6 5.Bxc4 c5",
  },
  { id: "B10", name: "Two Knights Defence", san: "1.e4 e5 2.Nf3 Nc6 3.Bc4 Nf6 4.d3 Be7 5.O-O O-O" },
  { id: "B11", name: "Philidor Defence", san: "1.e4 e5 2.Nf3 d6 3.d4 Nf6 4.Nc3 Nbd7 5.Bc4 Be7" },
  { id: "B12", name: "Dutch Defence", san: "1.d4 f5 2.g3 Nf6 3.Bg2 e6 4.Nf3 Be7 5.O-O O-O" },
];

const PIP = ["W1", "W3", "B7", "B8"] as const;
const ODETTE = [...PIP, "W4", "W7", "B2", "B10"] as const;
const RAVI = [...ODETTE, "W2", "W5", "B3", "B5", "B9"] as const;
const INGRID = [...RAVI, "W6", "W8", "B4", "B6", "B11"] as const;
const CORDELIA = [...INGRID, "B1", "B12"] as const;

export const PERSONA_BOOKS: Readonly<Record<PersonaId, readonly string[]>> = {
  pip: PIP,
  odette: ODETTE,
  ravi: RAVI,
  ingrid: INGRID,
  cordelia: CORDELIA,
};

export const bookLinesFor = (id: PersonaId): readonly BookLine[] => {
  const wanted = PERSONA_BOOKS[id];
  return BOOK_LINES.filter((line) => wanted.includes(line.id));
};

const cache = new Map<PersonaId, Book>();

export const personaBook = (id: PersonaId): Book => {
  const cached = cache.get(id);
  if (cached) return cached;
  const result = buildBook(bookLinesFor(id).map((line) => line.san));
  if (!result.ok) throw new RangeError(`book line ${result.error.line} is illegal at ${result.error.san}`);
  cache.set(id, result.book);
  return result.book;
};

export const personaBookPlies = (id: PersonaId): number => getPersona(id).bookPlies;

export const FULL_BOOK_PLIES = BOOK_FULL;
