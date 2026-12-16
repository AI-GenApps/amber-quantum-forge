/**
 * Proves the campaign is playable and that the player matters:
 * - the scripted sweeping bot (with the loadout the economy expects at that level) must win every
 *   one of the 60 levels, with at least one star, inside the run cap, on the level seed and on four
 *   other seeds;
 * - the idle bot (never moves) must lose every level after the first world;
 * - the bot's input log, recorded and encoded, must replay to the same score through `core.replay`.
 * Prints the difficulty table. `--out <file>` also writes it as Markdown.
 */
import { writeFileSync } from "node:fs";
import { createBattle } from "../src/battle";
import { type BotKind, createBot, playBot } from "../src/bots";
import {
  ENEMY_HITS,
  LEVEL_COUNT,
  LEVELS_PER_WORLD,
  MAX_RUN_TICKS,
  PLAYING,
} from "../src/constants";
import { levelOptions, replay, scoreOf } from "../src/core";
import { expectedLoadout } from "../src/economy";
import { LEVELS, levelSeed } from "../src/levels";
import { dailyLoadout, dailySeed, generateDaily } from "../src/levels/daily";
import { encodeMoves, recordMoves } from "../src/moves";
import { step } from "../src/step";
import type { Battle, Input } from "../src/types";

const EXTRA_SEEDS = [7919, 15838, 23757, 31676];

const play = (id: number, seed: number, kind: BotKind): { battle: Battle; inputs: Input[] } => {
  const level = LEVELS[id - 1];
  if (level === undefined) throw new Error(`no level ${id}`);
  const battle = createBattle(level, expectedLoadout(id), seed);
  const inputs: Input[] = [];
  const bot = createBot(kind);
  while (battle.status === PLAYING) {
    const input = bot(battle);
    inputs.push(input);
    step(battle, input);
  }
  return { battle, inputs };
};

const problems: string[] = [];
const rows: string[] = [];
const header =
  "| Lvl | World | Tower hits | Enemy hits | Gates | Par (s) | Bot stars | Bot time (s) | Bot integrity | Bot wins | Idle wins | Log moves | Log chars |";
rows.push(header, "|---|---|---|---|---|---|---|---|---|---|---|---|---|");

for (let id = 1; id <= LEVEL_COUNT; id += 1) {
  const level = LEVELS[id - 1];
  if (level === undefined) throw new Error(`no level ${id}`);
  const seeds = [levelSeed(id), ...EXTRA_SEEDS];
  let botWins = 0;
  let idleWins = 0;
  for (const seed of seeds) {
    const bot = play(id, seed, "sweep").battle;
    if (bot.status === 1 && bot.stars >= 1 && bot.endTick < MAX_RUN_TICKS) botWins += 1;
    if (play(id, seed, "idle").battle.status === 1) idleWins += 1;
  }
  const ref = play(id, levelSeed(id), "sweep");
  const moves = recordMoves(ref.inputs);
  const encoded = encodeMoves(moves);
  const replayed = replay(levelSeed(id), moves, levelOptions(id, expectedLoadout(id)));
  if (botWins !== seeds.length)
    problems.push(`level ${id}: the bot won ${botWins} of ${seeds.length} runs`);
  if (id > LEVELS_PER_WORLD && idleWins > 0)
    problems.push(`level ${id}: the idle bot won ${idleWins} runs`);
  if (!replayed.valid || replayed.score !== scoreOf(ref.battle) || !replayed.finished) {
    problems.push(`level ${id}: the recorded log does not replay to the same score`);
  }
  const enemyHits = level.waves.reduce(
    (sum, w) => sum + w.count * (ENEMY_HITS[w.type] as number),
    0,
  );
  const b = ref.battle;
  rows.push(
    `| ${id} | ${level.world} | ${level.towerHits} | ${enemyHits} | ${level.gates.length} | ${Math.round(level.par / 60)} | ${b.stars} | ${(b.endTick / 60).toFixed(1)} | ${b.integrity}/${b.stats.maxIntegrity} | ${botWins}/${seeds.length} | ${idleWins}/${seeds.length} | ${moves.length} | ${encoded.length} |`,
  );
}

// The daily generator: every day of the next N is winnable by the bot (and the idle bot rarely wins).
const daysIndex = process.argv.indexOf("--days");
const days = daysIndex >= 0 ? Number(process.argv[daysIndex + 1]) : 120;
let idleDailyWins = 0;
const start = Date.UTC(2027, 0, 1);
for (let day = 0; day < days; day += 1) {
  const date = new Date(start + day * 86_400_000).toISOString().slice(0, 10);
  const seed = dailySeed(date);
  const level = generateDaily(date);
  if (playBot(level, dailyLoadout(seed), seed, "sweep").status !== 1) {
    problems.push(`daily ${date}: the bot cannot clear it`);
  }
  if (playBot(level, dailyLoadout(seed), seed, "idle").status === 1) idleDailyWins += 1;
}
if (idleDailyWins * 5 > days) problems.push(`the idle bot won ${idleDailyWins} of ${days} dailies`);

const table = rows.join("\n");
console.log(table);
const outIndex = process.argv.indexOf("--out");
const outFile = outIndex >= 0 ? process.argv[outIndex + 1] : undefined;
if (outFile !== undefined) {
  writeFileSync(outFile, `# Level difficulty table (verify:levels)\n\n${table}\n`);
  console.log(`\nwrote ${outFile}`);
}
if (problems.length > 0) {
  console.error(`\nverify:levels FAILED\n${problems.join("\n")}`);
  process.exit(1);
}
console.log(
  `\nverify:levels OK: ${LEVEL_COUNT} levels cleared by the bot, idle bot fails after world 1; ${days} dailies fair (the idle bot won ${idleDailyWins})`,
);
