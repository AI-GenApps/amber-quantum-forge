import { fnv1a } from "../rng";
import { compareBoards } from "./compare";
import { generatePosition, type TrainingPosition } from "./generate";
import { DAILY_TIER, GENERATOR_VERSION } from "./tiers";

export const normalizeDailyDate = (text: string): string | null => {
  const match = /^(\d{4})-?(\d{2})-?(\d{2})$/.exec(text.trim());
  if (!match) return null;
  const [, year = "", month = "", day = ""] = match;
  const probe = new Date(Date.UTC(Number(year), Number(month) - 1, Number(day)));
  const valid =
    probe.getUTCFullYear() === Number(year) &&
    probe.getUTCMonth() === Number(month) - 1 &&
    probe.getUTCDate() === Number(day);
  return valid ? `${year}${month}${day}` : null;
};

const requireDate = (date: string): string => {
  const normalized = normalizeDailyDate(date);
  if (normalized === null) throw new RangeError(`not a calendar date: ${date}`);
  return normalized;
};

export const dailySeed = (date: string): number =>
  fnv1a(`ch-training-daily:${GENERATOR_VERSION}:${requireDate(date)}`);

export const dailyPosition = (date: string): TrainingPosition =>
  generatePosition(DAILY_TIER, dailySeed(date));

export const scoreDaily = (date: string, submittedPlacement: string): number | null => {
  const result = compareBoards(dailyPosition(date).fen, submittedPlacement);
  return result === null ? null : result.accuracy;
};
