import { execFileSync } from "node:child_process";
import { cpus } from "node:os";
import { join } from "node:path";
import { CERTIFIED } from "../src/certified";
import { SCANNED_THROUGH } from "../src/content/seeds";
import { ALL_KEYS, PROVE_BUDGET, ROOT, TARGETS } from "./lib/keys";
import { scanRound } from "./lib/pool";
import { runVerify } from "./lib/verify";
import { type Catalogue, writeCatalogue } from "./lib/write";

const argv = process.argv.slice(2);
const flag = (name: string): string | undefined =>
  argv.find((arg) => arg.startsWith(`--${name}=`))?.slice(name.length + 3);

const verifyOnly = argv.includes("--verify");
const only = flag("only");
const jobs = Number(flag("jobs") ?? Math.max(1, cpus().length - 1));
const budget = Number(flag("budget") ?? PROVE_BUDGET);
const override = flag("target");
const PER_JOB = 6;

const loadCatalogue = (): { catalogue: Catalogue; scanned: Record<string, number> } => {
  const catalogue: Catalogue = {};
  const scanned: Record<string, number> = {};
  for (const target of ALL_KEYS) {
    catalogue[target.key] = (CERTIFIED[target.key] ?? []).map(([seed, moves]) => ({ seed, moves }));
    scanned[target.key] = SCANNED_THROUGH[target.key] ?? 0;
  }
  return { catalogue, scanned };
};

const prove = async (): Promise<void> => {
  const { catalogue, scanned } = loadCatalogue();
  for (const target of TARGETS) {
    if (only !== undefined && only !== target.key) continue;
    const goal = override === undefined ? target.target : Number(override);
    const list = catalogue[target.key] ?? [];
    catalogue[target.key] = list;
    let next = (scanned[target.key] ?? 0) + 1;
    const started = performance.now();
    while (list.length < goal) {
      const round = await scanRound(target.key, next, jobs, PER_JOB, budget);
      const span = jobs * PER_JOB;
      const room = goal - list.length;
      const kept = round.certs.slice(0, room);
      list.push(...kept);
      const through =
        kept.length < round.certs.length ? (kept[kept.length - 1]?.seed ?? next) : next + span - 1;
      scanned[target.key] = through;
      next = through + 1;
      const seconds = Math.round((performance.now() - started) / 1000);
      console.log(
        `${target.key}: ${list.length}/${goal} certified, scanned through seed ${through} (${seconds}s)`,
      );
      writeCatalogue(catalogue, scanned);
    }
  }
  writeCatalogue(catalogue, scanned);
};

if (verifyOnly) {
  process.exit(runVerify() > 0 ? 1 : 0);
}
await prove();
execFileSync(process.execPath, [join(ROOT, "scripts", "prove-deals.ts"), "--verify"], {
  stdio: "inherit",
});
