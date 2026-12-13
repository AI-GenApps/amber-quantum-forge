import { parseFen, START_FEN } from "./fen";
import { createGame, type Game, type GameResultToken } from "./game";
import { BLACK } from "./types";

export interface PgnTags {
  Event: string;
  Site: string;
  Date: string;
  Round: string;
  White: string;
  Black: string;
  Result: string;
}

export interface ExportOptions {
  readonly tags?: Partial<PgnTags>;
  readonly result?: GameResultToken;
  readonly width?: number;
  readonly chess960?: boolean;
}

export type PgnErrorCode =
  | "bad-tag"
  | "bad-fen"
  | "unterminated"
  | "illegal-move"
  | "unsupported-variant";

export interface PgnError {
  readonly code: PgnErrorCode;
  readonly message: string;
  readonly ply?: number;
}

export type PgnImport =
  | {
      readonly ok: true;
      readonly game: Game;
      readonly tags: Readonly<Record<string, string>>;
      readonly result: GameResultToken;
    }
  | { readonly ok: false; readonly error: PgnError };

export const CHESS960_VARIANT = "Chess960";

const SUPPORTED_VARIANTS = new Set([
  "standard",
  "chess",
  "from position",
  "chess960",
  "chess 960",
  "fischerandom",
  "fischer random",
]);

const escapeTag = (value: string): string => value.replace(/\\/g, "\\\\").replace(/"/g, '\\"');

const wrap = (words: readonly string[], width: number): string => {
  const lines: string[] = [];
  let line = "";
  for (const word of words) {
    if (line && line.length + 1 + word.length > width) {
      lines.push(line);
      line = word;
    } else {
      line = line ? `${line} ${word}` : word;
    }
  }
  if (line) lines.push(line);
  return lines.join("\n");
};

export const exportPgn = (game: Game, options: ExportOptions = {}): string => {
  const result = options.result ?? game.result();
  const roster: PgnTags = {
    Event: "Casual game",
    Site: "?",
    Date: "????.??.??",
    Round: "-",
    White: "?",
    Black: "?",
    Result: result,
    ...options.tags,
  };
  roster.Result = result;
  const lines = Object.entries(roster).map(([name, value]) => `[${name} "${escapeTag(value)}"]`);
  const start = parseFen(game.initialFen);
  const chess960 = options.chess960 === true || (start.ok && start.position.chess960);
  if (chess960) lines.push(`[Variant "${CHESS960_VARIANT}"]`);
  if (chess960 || game.initialFen !== START_FEN) {
    lines.push('[SetUp "1"]', `[FEN "${escapeTag(game.initialFen)}"]`);
  }
  let number = start.ok ? start.position.fullmove : 1;
  let blackToMove = start.ok && start.position.turn === BLACK;
  const words: string[] = [];
  for (const entry of game.history()) {
    if (!blackToMove) words.push(`${number}.`);
    else if (words.length === 0) words.push(`${number}...`);
    words.push(entry.san);
    if (blackToMove) number++;
    blackToMove = !blackToMove;
  }
  words.push(result);
  return `${lines.join("\n")}\n\n${wrap(words, options.width ?? 80)}\n`;
};

const TAG_PATTERN = /^\s*\[(\w+)\s+"((?:[^"\\]|\\.)*)"\]/;

const readTags = (text: string): { tags: Record<string, string>; rest: string } | PgnError => {
  const tags: Record<string, string> = {};
  let rest = text.replace(/^\uFEFF/, "");
  for (;;) {
    const trimmed = rest.trimStart();
    if (!trimmed.startsWith("[")) return { tags, rest: trimmed };
    const match = TAG_PATTERN.exec(trimmed);
    if (!match) return { code: "bad-tag", message: "malformed tag pair" };
    tags[match[1] ?? ""] = (match[2] ?? "").replace(/\\(["\\])/g, "$1");
    rest = trimmed.slice(match[0].length);
  }
};

const stripMovetext = (text: string): string | PgnError => {
  let out = "";
  let depth = 0;
  for (let i = 0; i < text.length; i++) {
    const char = text.charAt(i);
    if (char === "{") {
      const end = text.indexOf("}", i);
      if (end < 0) return { code: "unterminated", message: "comment is not closed" };
      i = end;
      out += " ";
    } else if (char === ";") {
      const end = text.indexOf("\n", i);
      i = end < 0 ? text.length : end;
      out += " ";
    } else if (char === "(") {
      depth++;
      out += " ";
    } else if (char === ")") {
      depth--;
      if (depth < 0) return { code: "unterminated", message: "unbalanced variation" };
      out += " ";
    } else {
      out += depth > 0 ? " " : char;
    }
  }
  return depth === 0 ? out : { code: "unterminated", message: "variation is not closed" };
};

const RESULTS: readonly string[] = ["1-0", "0-1", "1/2-1/2", "*"];

export const importPgn = (text: string): PgnImport => {
  const read = readTags(text);
  if ("code" in read) return { ok: false, error: read };
  const { tags } = read;
  const body = stripMovetext(read.rest);
  if (typeof body !== "string") return { ok: false, error: body };
  const variant = tags.Variant;
  if (variant !== undefined && !SUPPORTED_VARIANTS.has(variant.trim().toLowerCase())) {
    return {
      ok: false,
      error: { code: "unsupported-variant", message: `variant "${variant}" is not supported` },
    };
  }
  const fen = tags.FEN;
  const parsed = fen === undefined ? null : parseFen(fen);
  if (parsed && !parsed.ok) {
    return { ok: false, error: { code: "bad-fen", message: parsed.error.message } };
  }
  const game = createGame(fen ?? START_FEN);
  let result: GameResultToken = "*";
  const tagResult = tags.Result;
  if (tagResult !== undefined && RESULTS.includes(tagResult)) result = tagResult as GameResultToken;
  let ply = 0;
  for (const raw of body.split(/\s+/)) {
    if (raw === "" || raw.startsWith("$")) continue;
    if (RESULTS.includes(raw)) {
      result = raw as GameResultToken;
      continue;
    }
    const token = raw.replace(/^\d+\.+/, "");
    if (token === "") continue;
    ply++;
    const played = game.play(token);
    if (!played.ok) {
      return {
        ok: false,
        error: { code: "illegal-move", message: `${token}: ${played.error.message}`, ply },
      };
    }
  }
  return { ok: true, game, tags, result };
};
