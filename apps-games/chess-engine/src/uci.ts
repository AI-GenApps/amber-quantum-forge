import { START_FEN } from "./board";
import { formatScore, moveToUci } from "./notation";
import { perft } from "./perft";
import type { InfoLine, SearchLimits } from "./search-state";
import { Searcher } from "./searcher";

export const ENGINE_NAME = "Shatranj Engine";
export const ENGINE_AUTHOR = "W3 Dev";

export interface EngineOptions {
  onOutput: (line: string) => void;
  hashMegabytes?: number;
}

export interface Engine {
  send(line: string): void;
  whenIdle(): Promise<void>;
  closeInput(): void;
}

const LIMIT_KEYS = [
  "wtime",
  "btime",
  "winc",
  "binc",
  "movestogo",
  "depth",
  "nodes",
  "movetime",
] as const;

export const parseGo = (tokens: readonly string[]): SearchLimits & { perft?: number } => {
  const limits: SearchLimits & { perft?: number } = {};
  for (let i = 1; i < tokens.length; i++) {
    const token = tokens[i] as string;
    if (token === "infinite" || token === "ponder") {
      limits.infinite = true;
    } else if (token === "perft") {
      limits.perft = Number(tokens[++i]);
    } else if ((LIMIT_KEYS as readonly string[]).includes(token)) {
      const value = Number(tokens[++i]);
      if (Number.isFinite(value)) limits[token as (typeof LIMIT_KEYS)[number]] = Math.max(0, value);
    }
  }
  return limits;
};

export const createEngine = (options: EngineOptions): Engine => {
  const out = options.onOutput;
  const searcher = new Searcher(options.hashMegabytes ?? 16);
  let chess960 = false;
  let goCount = 0;
  let stopCount = 0;
  let inputClosed = false;
  let infiniteRunning = false;
  let searching = false;
  let searchDone: Promise<void> = Promise.resolve();
  let chain: Promise<void> = Promise.resolve();
  let stopWaiters: (() => void)[] = [];

  const releaseStops = (): void => {
    const waiting = stopWaiters;
    stopWaiters = [];
    for (const wake of waiting) wake();
  };

  const formatInfo = (info: InfoLine): string => {
    const bound =
      info.bound === "lower" ? " lowerbound" : info.bound === "upper" ? " upperbound" : "";
    const pv = info.pv.map((move) => moveToUci(move, chess960)).join(" ");
    return (
      `info depth ${info.depth} seldepth ${info.seldepth} score ${formatScore(info.score)}${bound}` +
      ` nodes ${info.nodes} nps ${info.nps} time ${info.time} pv ${pv}`
    );
  };

  const setOption = (tokens: readonly string[]): void => {
    const valueAt = tokens.indexOf("value");
    const name = tokens
      .slice(tokens.indexOf("name") + 1, valueAt < 0 ? undefined : valueAt)
      .join(" ");
    const value = valueAt < 0 ? "" : tokens.slice(valueAt + 1).join(" ");
    const key = name.toLowerCase();
    if (key === "hash") {
      const megabytes = Number(value);
      if (Number.isFinite(megabytes) && megabytes >= 1) searcher.setHash(Math.min(1024, megabytes));
    } else if (key === "uci_chess960") {
      chess960 = value.toLowerCase() === "true";
    } else if (key === "clear hash") {
      searcher.newGame();
    }
  };

  const setPosition = (tokens: readonly string[]): void => {
    let index = 1;
    let fen = START_FEN;
    if (tokens[index] === "startpos") {
      index++;
    } else if (tokens[index] === "fen") {
      const parts: string[] = [];
      index++;
      while (index < tokens.length && tokens[index] !== "moves")
        parts.push(tokens[index++] as string);
      fen = parts.join(" ");
    } else {
      out("info string position needs startpos or fen");
      return;
    }
    const error = searcher.setFen(fen);
    if (error) {
      out(`info string invalid fen: ${error}`);
      return;
    }
    if (tokens[index] !== "moves") return;
    for (index++; index < tokens.length; index++) {
      if (!searcher.playUci(tokens[index] as string)) {
        out(`info string illegal move ${tokens[index]}`);
        return;
      }
    }
  };

  const runSearch = async (seq: number, limits: SearchLimits): Promise<void> => {
    searching = true;
    infiniteRunning = limits.infinite === true;
    try {
      const result = await searcher.search(limits, {
        onInfo: (info) => out(formatInfo(info)),
        shouldStop: () => stopCount >= seq,
      });
      if (result.bestMove === 0 && result.depth === 0) {
        out(`info depth 0 score ${formatScore(result.score)}`);
      }
      while (limits.infinite && stopCount < seq && !inputClosed) {
        await new Promise<void>((resolve) => stopWaiters.push(resolve));
      }
      if (result.bestMove === 0) {
        out("bestmove 0000");
      } else {
        const best = moveToUci(result.bestMove, chess960);
        const ponder =
          result.ponderMove !== 0 ? ` ponder ${moveToUci(result.ponderMove, chess960)}` : "";
        out(`bestmove ${best}${ponder}`);
      }
    } finally {
      searching = false;
      infiniteRunning = false;
    }
  };

  const handle = async (tokens: readonly string[], seq: number): Promise<void> => {
    const command = tokens[0];
    if (command === "uci") {
      out(`id name ${ENGINE_NAME}`);
      out(`id author ${ENGINE_AUTHOR}`);
      out("option name Hash type spin default 16 min 1 max 1024");
      out("option name UCI_Chess960 type check default false");
      out("uciok");
      return;
    }
    if (command === "isready") {
      out("readyok");
      return;
    }
    await searchDone;
    if (command === "ucinewgame") {
      searcher.newGame();
    } else if (command === "setoption") {
      setOption(tokens);
    } else if (command === "position") {
      setPosition(tokens);
    } else if (command === "d") {
      out(`info string fen ${searcher.board.toFen()}`);
    } else if (command === "eval") {
      out(`info string static eval ${searcher.evaluate()} cp (side to move)`);
    } else if (command === "go") {
      const limits = parseGo(tokens);
      if (limits.perft !== undefined) {
        const started = performance.now();
        const nodes = perft(searcher.board, Math.max(1, limits.perft));
        out(
          `info string perft ${limits.perft} nodes ${nodes} time ${Math.round(performance.now() - started)}`,
        );
        out(`Nodes searched: ${nodes}`);
        return;
      }
      searchDone = runSearch(seq, limits).catch((error: unknown) => {
        out(`info string search error ${String(error)}`);
        out("bestmove 0000");
      });
    }
  };

  const send = (line: string): void => {
    const tokens = line.trim().split(/\s+/).filter(Boolean);
    const command = tokens[0];
    if (command === undefined) return;
    if (command === "stop") {
      stopCount = goCount;
      releaseStops();
      return;
    }
    if (command === "quit") {
      stopCount = goCount;
      releaseStops();
      return;
    }
    let seq = goCount;
    if (command === "go") {
      stopCount = goCount;
      seq = ++goCount;
      releaseStops();
    }
    if (command === "isready" && searching) {
      out("readyok");
      return;
    }
    chain = chain
      .then(() => handle(tokens, seq))
      .catch((error: unknown) => {
        out(`info string error ${String(error)}`);
      });
  };

  return {
    send,
    whenIdle: async () => {
      await chain;
      await searchDone;
      await chain;
    },
    closeInput: () => {
      inputClosed = true;
      if (infiniteRunning) stopCount = goCount;
      releaseStops();
    },
  };
};
