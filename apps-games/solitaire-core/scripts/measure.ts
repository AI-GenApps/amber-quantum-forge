import { writeFileSync } from "node:fs";
import { cpus } from "node:os";
import { join } from "node:path";
import { PROVE_BUDGET } from "./lib/keys";
import { scanRound } from "./lib/pool";

const FIRST = 100000;
const SAMPLE = 200;
const KEYS = ["klondike-d1", "klondike-d3", "spider-s1", "spider-s2", "spider-s4", "freecell"];
const out = process.argv[2];
const jobs = Math.max(1, cpus().length - 1);
const perJob = Math.ceil(SAMPLE / jobs);

const lines = [
  "| Option set | Sample (seeds) | Winnable (solver line replay-checked) | Proven unwinnable | Unknown at budget |",
  "|---|---|---|---|---|",
];
for (const key of KEYS) {
  const round = await scanRound(key, FIRST, jobs, perJob, PROVE_BUDGET);
  const certs = round.certs;
  const sampled = jobs * perJob;
  const unknown = Math.max(0, sampled - certs.length - round.unwinnable);
  const pct = (n: number): string => `${n} (${Math.round((n / sampled) * 100)}%)`;
  lines.push(
    `| ${key} | ${sampled} (${FIRST} to ${FIRST + sampled - 1}) | ${pct(certs.length)} | ${round.unwinnable} | ${unknown} |`,
  );
  console.log(lines[lines.length - 1]);
}
const text = `Solver measurement: about ${SAMPLE} random deals per option set, node budget ${PROVE_BUDGET}.\n\n${lines.join("\n")}\n`;
if (out) writeFileSync(join(out), text);
