import { CERTIFIED } from "../../src/certified";
import { CERTIFIED_SEEDS } from "../../src/content/seeds";
import { dailyDeal } from "../../src/daily";
import { addDays } from "../../src/dates";
import { replay } from "../../src/replay";
import { VARIANT_IDS } from "../../src/types";
import { ALL_KEYS, optionsOf } from "./keys";

const WINDOW_START = { year: 2026, month: 1, day: 1 };
const WINDOW_DAYS = 365;

const verifyKey = (key: string, minimum: number): number => {
  const entries = CERTIFIED[key] ?? [];
  const options = optionsOf(key);
  let problems = 0;
  let moveTotal = 0;
  let previous = -1;
  for (const [seed, encoded] of entries) {
    if (seed <= previous) {
      problems++;
      console.log(`  ${key}: seed ${seed} is not strictly ascending`);
    }
    previous = seed;
    const result = replay({ options, seed }, encoded);
    if (!result.ok || !result.won) {
      problems++;
      console.log(`  ${key}: seed ${seed} does not replay to a win`);
    } else {
      moveTotal += result.moves;
    }
  }
  const listed = CERTIFIED_SEEDS[key] ?? [];
  if (listed.length !== entries.length || listed.some((seed, i) => seed !== entries[i]?.[0])) {
    problems++;
    console.log(`  ${key}: seeds.ts does not match the certified list`);
  }
  if (entries.length < minimum) {
    problems++;
    console.log(`  ${key}: ${entries.length} certified, ${minimum} required`);
  }
  const mean = entries.length === 0 ? 0 : Math.round(moveTotal / entries.length);
  console.log(
    `${key.padEnd(12)} certified ${String(entries.length).padStart(4)}  mean moves ${mean}`,
  );
  return problems;
};

const verifyDaily = (): number => {
  let problems = 0;
  for (const variant of VARIANT_IDS) {
    const seen = new Set<string>();
    for (let offset = 0; offset < WINDOW_DAYS; offset++) {
      const date = addDays(WINDOW_START, offset);
      const daily = dailyDeal(variant, date);
      const entry = daily === null ? undefined : CERTIFIED[daily.key]?.[daily.index];
      if (daily === null || entry === undefined || entry[0] !== daily.deal.seed) {
        problems++;
        console.log(`  daily ${variant}: day ${offset} has no certified deal`);
        break;
      }
      seen.add(`${daily.key}:${daily.deal.seed}`);
    }
    const repeats = WINDOW_DAYS - seen.size;
    if (repeats > 0)
      console.log(`  daily ${variant}: ${repeats} repeated deals in ${WINDOW_DAYS} days`);
    console.log(
      `daily ${variant.padEnd(9)} ${seen.size} distinct certified deals over ${WINDOW_DAYS} days`,
    );
  }
  return problems;
};

export const runVerify = (): number => {
  let problems = 0;
  for (const target of ALL_KEYS) problems += verifyKey(target.key, target.minimum);
  problems += verifyDaily();
  console.log(problems === 0 ? "verify: ok" : `verify: ${problems} problem(s)`);
  return problems;
};
