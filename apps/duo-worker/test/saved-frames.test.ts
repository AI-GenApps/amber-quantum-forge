import { expect, test } from "bun:test";
import { tables } from "@repo/duo-protocol/games";
import { event, parse } from "@repo/duo-protocol/party";
import { savedEvent } from "@repo/duo-protocol/saved-party";
import { random } from "../src/http";
import { rosterFor } from "../src/party-state";
import { participant, projection, supported } from "../src/saved-state";
import { advance } from "../src/table";
import { fixture, now } from "./saved-fixture";

test("repeated legal mismatches stay bounded on disk and when reopening old rooms", () => {
  const { s, a, begin } = fixture("pair-flip");
  begin();
  const t = s.table;
  if (!t) throw Error("Missing table");
  const layout = (t.state as { layout: number[] }).layout;
  const mismatch = layout.findIndex((v) => v !== layout[0]);
  for (let seq = 0; seq < 1600; seq++) {
    if (
      t.turn === null ||
      !advance(t, t.turn, {
        type: "move",
        seq,
        revision: 1,
        generation: 1,
        action: { flip: seq % 2 ? mismatch : 0 },
      })
    )
      throw Error("Rejected flip");
  }
  const state = t.state as { attempts: number; history: unknown[] };
  expect(state.attempts).toBe(800);
  expect(state.history.length).toBeLessThanOrEqual(128);
  state.history = Array(2000).fill(state.history[0]);
  for (const frame of [rosterFor(s, a.id, true, true), projection(s, a.id)])
    expect(JSON.stringify(frame).length).toBeLessThan(50000);
});
for (const game of tables)
  test(`${game} fits both protocols with maximum lobby and table payloads`, () => {
    const { s, a, begin } = fixture(game);
    if (game === "poker") {
      for (const seat of [2, 3, 5])
        s.members.push(participant(random(), seat, a.profile, now, random()));
      s.members.sort((x, y) => x.seat - y.seat);
      for (const m of s.members) m.ready = true;
    }
    begin();
    expect(supported(s)).toBeTrue();
    s.pending = Array.from({ length: 8 }, () => ({
      id: random(),
      code: "9999",
      hash: random(),
      profile: { ...a.profile, name: "W".repeat(20) },
      connection: random(),
      requestedAt: now,
      until: now + 900000,
      waiting: true,
    }));
    s.sequence = Number.MAX_SAFE_INTEGER;
    s.generation = s.revision = 2147483647;
    for (const m of s.members) m.epoch = 2147483647;
    const t = s.table;
    if (!t) throw Error("Missing table");
    t.seq = Number.MAX_SAFE_INTEGER;
    const repeat = (n: number, v: unknown) => Array(n).fill(v);
    const n = Number.MAX_SAFE_INTEGER;
    for (const m of s.members) {
      const legacy = rosterFor(s, m.id, true, true);
      const saved = projection(s, m.id);
      for (const frame of [legacy, saved]) {
        if (!frame.table) throw Error("Missing table projection");
        const view = frame.table.view;
        if ("history" in view) view.history = repeat(128, { pos: 19, symbol: 9, attempt: n });
        if ("waves" in view) view.waves = repeat(500, repeat(25, 24));
        if ("legal" in view) {
          view.legal = repeat(256, { from: 63, to: 63, promotion: 5, flags: 255 });
          view.captured = { p1: repeat(16, 12), p2: repeat(16, 12) };
        }
        if ("walls" in view)
          view.walls = repeat(72, { seat: "p2", orient: "upright", row: 5, col: 5 });
        if ("asked" in view)
          view.asked = view.askedOfMe = repeat(128, { question: 999, answer: false });
        if ("shots" in view) {
          view.shots = view.incoming = repeat(64, { cell: 63, result: "miss" });
          view.sunk = view.fleet = repeat(4, { row: 7, col: 7, length: 4, horizontal: false });
        }
        if ("discard" in view) view.discard = repeat(40, { kind: "step", steps: 12 });
        if ("players" in view) {
          view.board = repeat(5, 51);
          for (const p of view.players) p.cards = [51, 51];
        }
        if ("remaining" in view) view.remaining = repeat(4, 6);
        if ("sheets" in view) view.sheets.p1 = view.sheets.p2 = view.preview = repeat(21, n);
        if ("open" in view) view.open.p1 = view.open.p2 = repeat(12, 12);
        if ("squares" in view) view.squares = repeat(32, 4);
        const raw = JSON.stringify(frame);
        expect(raw.length).toBeLessThan(50000);
        expect(
          frame === legacy ? parse(event, raw, 50000) : parse(savedEvent, raw, 50000),
        ).not.toBeNull();
      }
    }
  });
