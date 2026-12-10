import { readFileSync } from "node:fs";
import { join } from "node:path";

const PLAN = join(
  import.meta.dirname,
  "..",
  "..",
  "..",
  "..",
  ".agents",
  "games",
  "chess",
  "content-plan.md",
);

export const planText = (): string => readFileSync(PLAN, "utf8");

export const tableRows = (text: string, prefix: RegExp): string[][] =>
  text
    .split("\n")
    .filter((line) => line.startsWith("|"))
    .map((line) =>
      line
        .split("|")
        .slice(1, -1)
        .map((cell) => cell.trim()),
    )
    .filter((cells) => prefix.test(cells[0] ?? ""));
