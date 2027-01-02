import { readFileSync } from "node:fs";
import { join } from "node:path";
import { create, frame, isPilot, pairGames, pilots, version, views } from "@repo/duo-protocol";
import { contests, isTable, tables } from "@repo/duo-protocol/games";
import { expect, it } from "vitest";
import { CATALOG, loadGame, ROOM_GAMES } from "../../two-player-shared/src/catalog";
import { capabilities } from "../../two-player-shared/src/online/capabilities";
import { enabled } from "../../two-player-shared/src/online/flags";

it("keeps production aligned with all 116 multiplayer games and the 2–5 player room", () => {
  const read = (file: string) =>
    JSON.parse(readFileSync(join(import.meta.dirname, "..", file), "utf8"));
  const { env } = read("../../apps/duo-worker/wrangler.jsonc");
  expect(env.local.vars.GAMES).toBe("*");
  expect(env.staging.vars.GAMES).toBe("*");
  expect(pilots).toHaveLength(9);
  expect(pairGames).toHaveLength(89);
  expect(tables).toHaveLength(19);
  expect(new Set([...pairGames, ...tables, ...contests, "snakes-ladders"]).size).toBe(
    ROOM_GAMES.length,
  );
  expect(env.production.vars.GAMES).toBe("*");
  expect(env.production.vars.ICE).toBe("turn");
  for (const target of [env.production, env.staging]) {
    expect(target.vars.PARTY_GAME).toBe("snakes-ladders");
    expect(target.vars.PARTY_MAX).toBe(5);
    expect(target.migrations.at(-1)).toEqual({
      tag: "v3-players",
      new_sqlite_classes: ["PlayerAccount"],
    });
    expect(target.migrations.at(-2)).toEqual({ tag: "v2-party", new_sqlite_classes: ["Party"] });
  }
  expect(
    env.production.durable_objects.bindings.map((item: { name: string }) => item.name),
  ).toEqual(["ROOMS", "PARTIES", "PLAYERS"]);
  const production = read("package.json").scripts["build:production"];
  expect(production).toContain("env.production.vars.GAMES");
  expect(production).toContain("VITE_DUO_PARTY=true");
  expect(read("package.json").scripts["build:pilot"]).toContain("VITE_DUO_GAMES='*'");
  expect(Object.keys(views).sort()).toEqual([...pilots].sort());
  for (const slug of pairGames) expect(CATALOG.some((entry) => entry.slug === slug)).toBe(true);
});

const realtime = ["sketch-guess", "quiz-night", "housie", "impostor", "charades"];
const threePlayer = ["sketch-guess", "impostor", "charades"];
const privateGames = new Map([
  ["card-chase", "Hidden draw order"],
  ["pair-flip", "Hidden cards"],
  ["mystery-faces", "Secret face and handoff"],
  ["animal-quiz", "Secret animal and handoff"],
  ["fleet-hunt", "Private fleet and handoff"],
  ["poker", "FullTable and bot seats"],
  ["dominoes", "Private tiles and handoff"],
  ["tint-twist", "Private cards and handoff"],
  ["truco", "Private cards and handoff"],
  ["rummy", "Private cards and handoff"],
]);

it("covers 109 local games and seven room-only games online", async () => {
  const rows = await Promise.all(
    ROOM_GAMES.map(async (entry) => {
      if (entry.roomOnly) {
        expect(CATALOG.some((g) => g.slug === entry.slug)).toBe(false);
        expect(capabilities(entry)).toMatchObject({
          local: false,
          bot: false,
          minPlayers: threePlayer.includes(entry.slug) ? 3 : 2,
          maxPlayers: entry.slug === "ludo" ? 4 : 5,
          privateInformation: entry.slug !== "ludo",
          kind: realtime.includes(entry.slug) ? "realtime" : "turn",
        });
        return `| ${entry.id} | ${entry.slug} | ${realtime.includes(entry.slug) ? "realtime" : "turn"} | ${entry.archetype} | 1 | — | — | — | Server / Party | Room only · ${threePlayer.includes(entry.slug) ? 3 : 2}–${entry.maxPlayers} players |`;
      }
      const { core, Table, FullTable } = await loadGame(entry);
      const { id, slug, archetype } = entry;
      expect(enabled(slug, "")).toBe(false);
      const supported = enabled(slug, "*");
      const capability = capabilities(entry, "*");
      expect(capability.kind).toBe(core.kind);
      expect(capability.multiple).toBe(supported);
      expect(capability.maxPlayers).toBeGreaterThanOrEqual(capability.minPlayers);
      expect(capability.privateInformation).toBe(privateGames.has(slug) || !!core.passDevice);
      if (FullTable || Table || core.passDevice || privateGames.has(slug))
        expect(supported).toBe(false);
      if (!supported) {
        expect(create.safeParse({ version, game: slug }).success).toBe(false);
        expect(frame.safeParse({ type: "select", generation: 1, game: slug }).success).toBe(false);
        expect(
          frame.safeParse({ type: "hello", generation: 1, version, games: [slug] }).success,
        ).toBe(false);
      }
      const reason =
        slug === "snakes-ladders"
          ? "Multiple Phones · 2–5 players"
          : isTable(slug)
            ? `Server table · ${privateGames.get(slug) ?? "2 players"}`
            : "WebRTC 2-phone";
      const adapter =
        core.kind === "turn"
          ? "Turn"
          : slug === "palm-slap"
            ? "Tap"
            : slug === "air-hockey"
              ? "Paddle"
              : "Realtime";
      return (
        "| " +
        [
          id,
          slug,
          core.kind,
          archetype,
          entry.minTouchPoints,
          ...(supported
            ? [
                adapter,
                isPilot(slug) ? slug : "realtimeAction",
                isPilot(slug) ? "Seat schema" : "Seat view",
                isPilot(slug) ? "Chromium pair" : "Wire sync test",
                "WebRTC pair + room",
              ]
            : ["—", "—", "—", "Server / Party", reason]),
        ].join(" | ") +
        " |"
      );
    }),
  );
  const header = [
    "# Two-phone coverage",
    "",
    "Generated by the online catalog test. Covers all 116 catalog games: 89 WebRTC pair/room games, 19 server-authoritative tables, Ludo for 2–4 players, Sketch & Guess, Impostor and Charades for 3–5 players, Quiz Night, Crazy Eights, Housie and Snakes and Ladders for 2–5 players. Physical device qualification is pending for every entry.",
    "",
    "| ID | Game | Kind | Kit | Touches | Adapter | Action check | Projection | Evidence | Scope or exclusion |",
    "| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |",
  ];
  await expect([...header, ...rows, ""].join("\n")).toMatchFileSnapshot(
    "../../../tasks/epics/34-two-player-webrtc/coverage.md",
  );
}, 30000);
