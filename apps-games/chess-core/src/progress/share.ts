import type { Objective } from "../content/types";
import { formatDate, type LocalDate } from "../daily";

const WORDS: readonly string[] = ["zero", "one", "two", "three", "four", "five", "six", "seven"];

const count = (n: number): string => WORDS[n] ?? String(n);

export const formatDuration = (seconds: number): string => {
  const whole = Number.isFinite(seconds) ? Math.max(0, Math.round(seconds)) : 0;
  const minutes = Math.floor(whole / 60);
  return `${minutes}:${String(whole % 60).padStart(2, "0")}`;
};

export const objectiveGoal = (objective: Objective): string => {
  const n = count(objective.n);
  switch (objective.type) {
    case "mate":
      return `Mate in ${n}`;
    case "win-material":
      return `Win material in ${n}`;
    case "promote":
      return `Promote in ${n}`;
    case "stalemate":
      return `Stalemate in ${n}`;
    case "draw":
      return `Draw in ${n}`;
  }
};

export interface DailyShareInput {
  readonly date: LocalDate;
  readonly stars: number;
  readonly seconds: number;
  readonly objective: Objective;
  readonly streak: number | null;
}

export const dailyShareText = (input: DailyShareInput): string => {
  const stars = Math.max(1, Math.min(3, Math.floor(input.stars)));
  const lines = [
    `Chess Daily ${formatDate(input.date)}`,
    `${stars} ${stars === 1 ? "star" : "stars"}  ${formatDuration(input.seconds)}`,
    objectiveGoal(input.objective),
  ];
  if (input.streak !== null && input.streak > 0) lines.push(`Streak ${input.streak}`);
  return lines.join("\n");
};

export const pgnShareText = (pgn: string): string => pgn.trimEnd();
