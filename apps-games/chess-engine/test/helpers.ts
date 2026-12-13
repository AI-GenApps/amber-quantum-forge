import { spawn } from "node:child_process";
import { createEngine, type Engine } from "../src/uci";

export interface Session {
  engine: Engine;
  lines: string[];
  send(line: string): void;
  waitFor(predicate: (line: string) => boolean, timeoutMs?: number): Promise<string>;
  waitCount(count: number, predicate: (line: string) => boolean, timeoutMs?: number): Promise<void>;
}

export const startSession = (hashMegabytes = 8): Session => {
  const lines: string[] = [];
  const waiters: (() => void)[] = [];
  const engine = createEngine({
    hashMegabytes,
    onOutput: (line) => {
      lines.push(line);
      for (const wake of waiters.splice(0)) wake();
    },
  });
  const poll = async <T>(read: () => T | undefined, timeoutMs: number): Promise<T> => {
    const deadline = Date.now() + timeoutMs;
    for (;;) {
      const value = read();
      if (value !== undefined) return value;
      if (Date.now() > deadline) throw new Error(`timed out; output so far:\n${lines.join("\n")}`);
      await new Promise<void>((resolve) => {
        waiters.push(resolve);
        setTimeout(resolve, 20);
      });
    }
  };
  return {
    engine,
    lines,
    send: (line) => engine.send(line),
    waitFor: (predicate, timeoutMs = 60000) => poll(() => lines.find(predicate), timeoutMs),
    waitCount: async (count, predicate, timeoutMs = 60000) => {
      await poll(() => (lines.filter(predicate).length >= count ? true : undefined), timeoutMs);
    },
  };
};

export const mirrorFen = (fen: string): string => {
  const [placement = "", side = "w", castling = "-", ep = "-", half = "0", full = "1"] =
    fen.split(" ");
  const rows = placement
    .split("/")
    .reverse()
    .map((row) =>
      [...row]
        .map((c) => (/[a-z]/.test(c) ? c.toUpperCase() : /[A-Z]/.test(c) ? c.toLowerCase() : c))
        .join(""),
    );
  const swapped =
    castling === "-"
      ? "-"
      : [...castling]
          .map((c) => (c === c.toLowerCase() ? c.toUpperCase() : c.toLowerCase()))
          .join("");
  const mirroredEp = ep === "-" ? "-" : `${ep.charAt(0)}${9 - Number(ep.charAt(1))}`;
  return `${rows.join("/")} ${side === "w" ? "b" : "w"} ${swapped} ${mirroredEp} ${half} ${full}`;
};

export interface ScoreInfo {
  depth: number;
  kind: "cp" | "mate";
  value: number;
  bound: "" | "lowerbound" | "upperbound";
  nodes: number;
  pv: string[];
}

export const parseInfo = (line: string): ScoreInfo | null => {
  const match =
    /^info depth (\d+) seldepth (\d+) score (cp|mate) (-?\d+)( lowerbound| upperbound)? nodes (\d+) nps (\d+) time (\d+) pv (.+)$/.exec(
      line,
    );
  if (!match) return null;
  return {
    depth: Number(match[1]),
    kind: match[3] as "cp" | "mate",
    value: Number(match[4]),
    bound: (match[5]?.trim() ?? "") as ScoreInfo["bound"],
    nodes: Number(match[6]),
    pv: (match[9] ?? "").split(" "),
  };
};

export interface Cli {
  send(line: string): void;
  lines: string[];
  waitFor(predicate: (line: string) => boolean, timeoutMs?: number): Promise<string>;
  end(): void;
  closed: Promise<number | null>;
}

export const spawnCli = (cliPath: string): Cli => {
  const child = spawn("bun", [cliPath], { stdio: ["pipe", "pipe", "inherit"] });
  const lines: string[] = [];
  let buffer = "";
  child.stdout.setEncoding("utf8");
  child.stdout.on("data", (chunk: string) => {
    buffer += chunk;
    const parts = buffer.split("\n");
    buffer = parts.pop() ?? "";
    for (const part of parts) lines.push(part);
  });
  const closed = new Promise<number | null>((resolve) =>
    child.on("close", (code) => resolve(code)),
  );
  return {
    lines,
    closed,
    send: (line) => {
      child.stdin.write(`${line}\n`);
    },
    end: () => {
      child.stdin.end();
    },
    waitFor: async (predicate, timeoutMs = 60000) => {
      const deadline = Date.now() + timeoutMs;
      for (;;) {
        const found = lines.find(predicate);
        if (found !== undefined) return found;
        if (Date.now() > deadline)
          throw new Error(`timed out; output so far:\n${lines.join("\n")}`);
        await new Promise((resolve) => setTimeout(resolve, 5));
      }
    },
  };
};
