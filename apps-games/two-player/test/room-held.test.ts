import type { Game, Seat } from "@repo/duo-protocol";
import { expect, it, vi } from "vitest";
import { CATALOG, findGame, loadGame } from "../../two-player-shared/src/catalog";
import { releaseHeld } from "../../two-player-shared/src/online/held";
import { Match } from "../../two-player-shared/src/online/match";

const cases: [Game, (seat: Seat) => unknown[]][] = [
  [
    "cash-grab",
    () => [
      { type: "up", id: 2 },
      { type: "up", id: 7 },
    ],
  ],
  [
    "pinball-duel",
    (seat) => ["left", "right"].map((side) => ({ type: "flip", seat, side, down: false })),
  ],
  ["tank-duel", () => ["move", "aim"].map((stick) => ({ type: "release", stick }))],
  ["splat-race", () => [{ type: "stick", x: 0, y: 0 }]],
  ["hoops-duel", () => [{ type: "steer", x: 0, y: 0 }]],
  ["track-racers", () => [{ type: "throttle", on: false }]],
  ["wheelie", () => [{ type: "hold", throttle: false, brake: false }]],
  ["cheese-dash", () => [{ type: "press", down: false }]],
  ["castle-smash", () => [{ type: "cancel" }]],
  ["car-clash", (seat) => [{ type: "drive", seat, on: false }]],
];
for (const slug of ["spinner-bowl", "mini-soccer", "ice-waddle"] as const)
  cases.push([slug, (seat) => [{ type: "release", seat }]]);
for (const slug of [
  "bullseye-bow",
  "dart-board",
  "snow-fight",
  "flick-soccer",
  "putt-shot",
  "mini-golf",
  "power-kick-golf",
  "carrom",
  "pool-8",
  "sling-puck",
  "bow-rush",
] as const)
  cases.push([slug, () => [{ type: "cancel" }]]);
for (const slug of [
  "air-hockey",
  "brick-rally",
  "table-tennis",
  "crab-volley",
  "cracking-ice",
  "circuit-cars",
  "beetle-ball",
  "cop-and-robber",
  "crown-chase",
  "bumper-arena",
  "star-catcher",
  "beach-ball",
] as const)
  cases.push([slug, () => [{ type: "release" }]]);

it.each(cases)("%s clears only the controls held by the interrupted seat", (slug, expected) => {
  for (const seat of ["p1", "p2"] as const) {
    const submit = vi.fn(() => true);
    releaseHeld(slug, { submit, view: () => ({ fingers: [{ id: 2 }, { id: 7 }] }) }, seat);
    expect(submit.mock.calls).toEqual(expected(seat).map((action) => [seat, action]));
  }
});

it.each([
  "pinball-duel",
  "tank-duel",
  "splat-race",
] as const)("%s clears both seats on suspension and checkpoint recovery", async (slug) => {
  const entry = findGame(CATALOG, slug);
  if (!entry) throw Error(slug);
  const mod = await loadGame(entry);
  const guest: Match = new Match(
    slug,
    "p2",
    1,
    (m, motion) => host.receive(m, !!motion),
    () => {},
    mod,
  );
  const host: Match = new Match(
    slug,
    "p1",
    1,
    (m, motion) => guest.receive(m, !!motion),
    () => {},
    mod,
  );
  vi.useFakeTimers();
  try {
    host.start();
    guest.start();
    vi.advanceTimersByTime(3500);
    for (const player of [host, guest]) {
      if (slug === "pinball-duel") {
        for (const side of ["left", "right"])
          expect(player.submit({ type: "flip", seat: player.seat, side, down: true })).toBe(true);
      } else if (slug === "tank-duel") {
        for (const type of ["move", "aim"]) expect(player.submit({ type, x: 1, y: 0 })).toBe(true);
      } else expect(player.submit({ type: "stick", x: 1, y: 0 })).toBe(true);
    }
    vi.advanceTimersByTime(120);
    const held = (active: boolean) => {
      const each = (value: unknown) => ({ p1: value, p2: value });
      if (slug === "pinball-duel")
        return { flippers: each({ left: { down: active }, right: { down: active } }) };
      if (slug === "tank-duel")
        return { tanks: each({ mx: active ? expect.any(Number) : 0, firing: active }) };
      return { sticks: each({ x: active ? 1 : 0, y: 0 }) };
    };
    const saved = structuredClone(host.save());
    expect(saved?.checkpoint.game).toMatchObject(held(true));
    if (slug === "tank-duel")
      expect(saved?.checkpoint.game).toMatchObject({ tanks: { p2: { mx: -1 } } });
    guest.suspend();
    host.suspend();
    expect(host.save()?.checkpoint.game).toMatchObject(held(false));
    const restored = new Match(
      slug,
      "p1",
      2,
      () => {},
      () => {},
      mod,
      saved,
    );
    restored.start();
    restored.stop();
    expect(restored.save()?.checkpoint.game).toMatchObject(held(false));
  } finally {
    host.stop();
    guest.stop();
    vi.useRealTimers();
  }
});

it.each([
  "putt-shot",
  "mini-golf",
  "power-kick-golf",
] as const)("%s cancels a held shot on suspend and restore", async (slug) => {
  const entry = findGame(CATALOG, slug);
  if (!entry) throw Error(slug);
  const mod = await loadGame(entry);
  const host = new Match(
    slug,
    "p1",
    1,
    () => {},
    () => {},
    mod,
  );
  vi.useFakeTimers();
  try {
    host.start();
    vi.advanceTimersByTime(3500);
    expect(host.submit({ type: "aim", dx: -30, dy: 45 })).toBe(true);
    if (slug === "power-kick-golf") expect(host.submit({ type: "hold" })).toBe(true);
    vi.advanceTimersByTime(300);
    const saved = structuredClone(host.save());
    expect(saved?.checkpoint.game).toMatchObject({ aim: { dx: -30, dy: 45 } });
    host.suspend();
    const restored = new Match(
      slug,
      "p1",
      2,
      () => {},
      () => {},
      mod,
      saved,
    );
    for (const player of [host, restored])
      expect(player.save()?.checkpoint.game).toMatchObject({
        aim: null,
        holdTick: null,
        turn: "p1",
        stage: "aim",
        used: { p1: 0, p2: 0 },
      });
  } finally {
    host.stop();
    vi.useRealTimers();
  }
});

it("rejects late Hoops releases from a frozen board until the room resumes", async () => {
  const entry = findGame(CATALOG, "hoops-duel");
  if (!entry) throw Error("hoops-duel");
  const mod = await loadGame(entry);
  const host = new Match(
    "hoops-duel",
    "p1",
    1,
    () => {},
    () => {},
    mod,
  );
  vi.useFakeTimers();
  try {
    host.start();
    vi.advanceTimersByTime(3500);
    expect(host.submit({ type: "steer", x: 1, y: 0 })).toBe(true);
    host.suspend();
    const frozen = structuredClone(host.save()?.checkpoint.game);
    expect(host.submit({ type: "release" })).toBe(false);
    expect(host.save()?.checkpoint.game).toEqual(frozen);
    host.resume(2);
    host.start();
    expect(host.submit({ type: "steer", x: 1, y: 0 })).toBe(true);
    expect(host.submit({ type: "release" })).toBe(true);
  } finally {
    host.stop();
    vi.useRealTimers();
  }
});
