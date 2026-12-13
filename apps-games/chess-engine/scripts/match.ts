import { spawn } from "node:child_process";
import { mkdirSync, writeFileSync } from "node:fs";
import { dirname } from "node:path";
import { fileURLToPath } from "node:url";
import type { PersonaId } from "@web-games/chess-core";
import { type GameRecord, playGame, score } from "./match-lib";

// Usage: bun scripts/match.ts [--games 20] [--movetime 1000] [--opponent cordelia] [--parallel 4]
//        [--out path] [--game N]   (--game N plays one game and prints its record as JSON)
const args = process.argv.slice(2);
const option = (name: string, fallback: string): string => {
  const at = args.indexOf(`--${name}`);
  return at >= 0 ? (args[at + 1] ?? fallback) : fallback;
};

const games = Number(option("games", "20"));
const movetime = Number(option("movetime", "1000"));
const opponent = option("opponent", "cordelia") as PersonaId;
const parallel = Math.max(1, Number(option("parallel", "1")));
const out = option("out", "");
const single = option("game", "");

if (single !== "") {
  const record = await playGame(Number(single), { opponent, movetime, maxPlies: 300 });
  console.log(JSON.stringify(record));
  process.exit(0);
}

const records: GameRecord[] = [];
const queue = Array.from({ length: games }, (_, index) => index);
const runOne = async (): Promise<void> => {
  for (let index = queue.shift(); index !== undefined; index = queue.shift()) {
    const child = spawn(
      "bun",
      [
        fileURLToPath(import.meta.url),
        "--game",
        String(index),
        "--movetime",
        String(movetime),
        "--opponent",
        opponent,
      ],
      { stdio: ["ignore", "pipe", "inherit"] },
    );
    let text = "";
    child.stdout.setEncoding("utf8");
    child.stdout.on("data", (chunk: string) => {
      text += chunk;
    });
    await new Promise((resolve) => child.on("close", resolve));
    const record = JSON.parse(text.trim().split("\n").pop() ?? "{}") as GameRecord;
    records.push(record);
    console.log(
      `game ${String(record.index + 1).padStart(2)}: engine ${record.engineWhite ? "white" : "black"}` +
        ` ${record.result} (${record.reason}, ${record.plies} plies)`,
    );
  }
};
await Promise.all(Array.from({ length: parallel }, runOne));
records.sort((a, b) => a.index - b.index);
const { points, total } = score(records);
const wins = records.filter((r) => r.result === "win").length;
const draws = records.filter((r) => r.result === "draw").length;
const summary = [
  `Shatranj Engine vs ${opponent}: ${total} games, ${movetime} ms per move for the engine (opponent: its own search budget)`,
  `wins ${wins}, draws ${draws}, losses ${total - wins - draws}`,
  `score ${points} / ${total} = ${((points / total) * 100).toFixed(1)}%`,
  "",
  ...records.map(
    (r) =>
      `game ${r.index + 1}: opening ${r.opening} | engine ${r.engineWhite ? "white" : "black"} | ${r.result} | ${r.reason} | ${r.plies} plies`,
  ),
  "",
].join("\n");
console.log(summary);
if (out) {
  mkdirSync(dirname(out), { recursive: true });
  writeFileSync(out, summary);
}
