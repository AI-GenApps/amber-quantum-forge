import { expect, test } from "bun:test";
import { missingObjects } from "./verify-schema.mjs";

const tables = {
  "public.ludo_players": {
    name: "ludo_players",
    columns: { persona: { name: "persona", type: "jsonb" } },
    indexes: { by_id: { name: "by_id", isUnique: true } },
    compositePrimaryKeys: {},
    foreignKeys: {},
    checkConstraints: {},
    uniqueConstraints: {},
  },
};

const expected = [
  "table ludo_players",
  "column ludo_players.persona jsonb",
  "index ludo_players.by_id true",
  "trigger match_deadlines.match_deadlines_notify",
];

test("accepts a matching schema with extra objects", () => {
  expect(missingObjects(tables, new Set([...expected, "table unrelated"]))).toEqual([]);
});

test("identifies each missing requirement", () => {
  for (const key of expected) {
    expect(missingObjects(tables, new Set(expected.filter((item) => item !== key)))).toEqual([key]);
  }
});

test("rejects a wrong type and lost index uniqueness", () => {
  const actual = new Set([
    expected[0],
    "column ludo_players.persona text",
    "index ludo_players.by_id false",
    expected[3],
  ]);
  expect(missingObjects(tables, actual)).toEqual(expected.slice(1, 3));
});
