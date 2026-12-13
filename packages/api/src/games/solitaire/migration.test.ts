import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";

const migrations = resolve(__dirname, "../../../../db/migrations");
const read = (name: string) => readFileSync(resolve(migrations, name), "utf8");
const journal = JSON.parse(read("meta/_journal.json")) as {
  entries: { idx: number; tag: string }[];
};
const tag = "0015_solitaire_online";

describe("migration 0015 (Solitaire online)", () => {
  const statements = read(`${tag}.sql`)
    .split("--> statement-breakpoint")
    .map((s) => s.trim())
    .filter(Boolean);

  it("only creates tables and indexes, and only Solitaire ones", () => {
    expect(statements.length).toBeGreaterThan(0);
    for (const statement of statements) {
      expect(statement).toMatch(/^CREATE (TABLE|INDEX) "solitaire_/);
    }
    const sqlText = read(`${tag}.sql`);
    expect(sqlText).not.toMatch(/\b(ALTER|DROP|DELETE|UPDATE|TRUNCATE|INSERT)\b/i);
    expect(sqlText.match(/CREATE TABLE "(\w+)"/g)?.sort()).toEqual([
      'CREATE TABLE "solitaire_daily_results"',
      'CREATE TABLE "solitaire_players"',
      'CREATE TABLE "solitaire_saves"',
    ]);
  });

  it("is journal entry 15, right after 0014, with a snapshot chained to 0014", () => {
    const at = journal.entries.findIndex((entry) => entry.tag === tag);
    expect(journal.entries[at]).toMatchObject({ idx: 15, tag });
    expect(journal.entries[at - 1]?.tag).toBe("0014_chess_username_unique");
    const previous = JSON.parse(read("meta/0014_snapshot.json")) as { id: string };
    const snapshot = JSON.parse(read("meta/0015_snapshot.json")) as {
      prevId: string;
      tables: Record<string, unknown>;
    };
    expect(snapshot.prevId).toBe(previous.id);
    expect(Object.keys(snapshot.tables)).toEqual(
      expect.arrayContaining([
        "public.solitaire_players",
        "public.solitaire_saves",
        "public.solitaire_daily_results",
      ]),
    );
  });
});
