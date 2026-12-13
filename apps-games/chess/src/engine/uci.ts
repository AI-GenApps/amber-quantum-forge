import type { Score } from "./score";

export interface UciInfo {
  readonly depth: number;
  readonly seldepth?: number;
  readonly multipv?: number;
  readonly score: Score;
  readonly bound?: "lower" | "upper";
  readonly nodes?: number;
  readonly nps?: number;
  readonly time?: number;
  readonly pv?: readonly string[];
}

const INTEGER = /^-?\d+$/;

const integer = (token: string | undefined): number | null =>
  token !== undefined && INTEGER.test(token) ? Number(token) : null;

/**
 * Parse one line of engine output. Returns null for anything that is not an
 * `info` line with a depth and a score: "info string ...", "info ... currmove ...",
 * bestmove, uciok and malformed lines are all ignored.
 */
export const parseInfo = (line: string): UciInfo | null => {
  const tokens = line.trim().split(/\s+/);
  if (tokens[0] !== "info" || tokens[1] === "string") return null;
  let depth: number | null = null;
  let score: Score | null = null;
  let seldepth: number | null = null;
  let multipv: number | null = null;
  let nodes: number | null = null;
  let nps: number | null = null;
  let time: number | null = null;
  let bound: "lower" | "upper" | null = null;
  let pv: string[] | null = null;
  for (let i = 1; i < tokens.length; i++) {
    const key = tokens[i];
    if (key === "depth") depth = integer(tokens[++i]);
    else if (key === "seldepth") seldepth = integer(tokens[++i]);
    else if (key === "multipv") multipv = integer(tokens[++i]);
    else if (key === "nodes") nodes = integer(tokens[++i]);
    else if (key === "nps") nps = integer(tokens[++i]);
    else if (key === "time") time = integer(tokens[++i]);
    else if (key === "score") {
      const kind = tokens[++i];
      const value = integer(tokens[++i]);
      if ((kind !== "cp" && kind !== "mate") || value === null) return null;
      score = { kind, value };
    } else if (key === "lowerbound") bound = "lower";
    else if (key === "upperbound") bound = "upper";
    else if (key === "pv") {
      pv = tokens.slice(i + 1);
      break;
    }
  }
  if (depth === null || score === null) return null;
  return {
    depth,
    score,
    ...(seldepth === null ? {} : { seldepth }),
    ...(multipv === null ? {} : { multipv }),
    ...(bound === null ? {} : { bound }),
    ...(nodes === null ? {} : { nodes }),
    ...(nps === null ? {} : { nps }),
    ...(time === null ? {} : { time }),
    ...(pv === null || pv.length === 0 ? {} : { pv }),
  };
};

export const parseBestMove = (line: string): { move: string; ponder?: string } | null => {
  const tokens = line.trim().split(/\s+/);
  if (tokens[0] !== "bestmove" || tokens[1] === undefined) return null;
  const ponderAt = tokens.indexOf("ponder");
  const ponder = ponderAt > 0 ? tokens[ponderAt + 1] : undefined;
  return ponder === undefined ? { move: tokens[1] } : { move: tokens[1], ponder };
};
