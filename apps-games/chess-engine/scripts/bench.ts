import { mkdirSync, writeFileSync } from "node:fs";
import { dirname } from "node:path";
import { Searcher } from "../src/searcher";
import { BENCH_POSITIONS } from "./bench-positions";

// Usage: bun scripts/bench.ts [--depth 15] [--hash 16] [--out path]
const args = process.argv.slice(2);
const option = (name: string, fallback: string): string => {
  const at = args.indexOf(`--${name}`);
  return at >= 0 ? (args[at + 1] ?? fallback) : fallback;
};
const depth = Number(option("depth", "15"));
const hash = Number(option("hash", "16"));
const out = option("out", "");

const searcher = new Searcher(hash);
const rows: string[] = [];
const times: number[] = [];
let totalNodes = 0;
let totalTime = 0;
for (const { name, fen } of BENCH_POSITIONS) {
  searcher.newGame();
  const error = searcher.setFen(fen);
  if (error) throw new Error(`${name}: ${error}`);
  const started = performance.now();
  const result = await searcher.search({ depth });
  const time = performance.now() - started;
  times.push(time);
  totalNodes += result.nodes;
  totalTime += time;
  rows.push(
    `${name.padEnd(16)} depth ${String(result.depth).padStart(2)}  nodes ${String(result.nodes).padStart(9)}  ` +
      `nps ${String(Math.round((result.nodes * 1000) / Math.max(1, time))).padStart(8)}  time ${(time / 1000).toFixed(2).padStart(6)} s`,
  );
}
const sorted = [...times].sort((a, b) => a - b);
const median = sorted[Math.floor(sorted.length / 2)] as number;
const lines = [
  `Shatranj Engine bench: depth ${depth}, hash ${hash} MB, ${BENCH_POSITIONS.length} positions (bun ${process.versions.bun ?? "n/a"}, node ${process.versions.node})`,
  ...rows,
  "",
  `start position: ${((times[0] as number) / 1000).toFixed(2)} s (target <= 5 s)`,
  `slowest position: ${(Math.max(...times) / 1000).toFixed(2)} s (target <= 30 s)`,
  `median: ${(median / 1000).toFixed(2)} s (target <= 10 s)`,
  `total: ${totalNodes} nodes in ${(totalTime / 1000).toFixed(2)} s = ${Math.round((totalNodes * 1000) / totalTime)} nps`,
  "",
];
console.log(lines.join("\n"));
if (out) {
  mkdirSync(dirname(out), { recursive: true });
  writeFileSync(out, lines.join("\n"));
}
