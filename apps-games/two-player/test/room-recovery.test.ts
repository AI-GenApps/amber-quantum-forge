import { frame, isMotionAction } from "@repo/duo-protocol";
import { concealed, pairGames } from "@repo/duo-protocol/games";
import { expect, it, vi } from "vitest";
import { CATALOG, findGame, loadGame } from "../../two-player-shared/src/catalog";
import { Match } from "../../two-player-shared/src/online/match";
import {
  decodeCheckpoint,
  encodeCheckpoint,
} from "../../two-player-shared/src/online/party/checkpoint";

it.each(
  pairGames,
)("%s resumes a serialized host checkpoint with the same seat view", async (slug) => {
  const entry = findGame(CATALOG, slug);
  if (!entry) throw Error("Missing game " + slug);
  const mod = await loadGame(entry);
  const original = new Match(
    slug,
    "p1",
    1,
    () => {},
    () => {},
    mod,
  );
  original.start();
  original.suspend();
  const saved = JSON.parse(JSON.stringify(original.save(), encodeCheckpoint), decodeCheckpoint);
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
  expect(restored.state?.view).toEqual(original.state?.view);
  expect(restored.state?.scores).toEqual(original.state?.scores);
  expect(restored.state?.phase).toEqual(original.state?.phase);
});

it.each([
  ...concealed,
  "quick-shot",
  "castle-smash",
  "bow-rush",
] as const)("%s checkpoints resume before a concealed guest input", async (slug) => {
  const entry = findGame(CATALOG, slug);
  if (!entry) throw Error(slug);
  const mod = await loadGame(entry);
  const send = vi.fn();
  const m = new Match(slug, "p1", 1, send, () => {}, mod);
  vi.useFakeTimers();
  try {
    m.start();
    for (let n = 0; n < 150; n++) {
      const view = m.state?.view;
      if (
        m.state?.phase === "playing" &&
        (slug !== "topping-memory" ||
          (view && typeof view === "object" && "phase" in view && view.phase === "build"))
      )
        break;
      vi.advanceTimersByTime(100);
    }
    const view = m.state?.view;
    const action = {
      "quick-shot": { type: "lock" },
      "castle-smash": { type: "charge", on: true },
      "bow-rush": { type: "draw", x: 20 },
      "rock-paper-scissors": { pick: "rock" },
      "hammer-strike": { type: "tap" },
      "topping-memory": { type: "place", topping: 2 },
      "spot-kicks": {
        type:
          view && typeof view === "object" && "role" in view && view.role === "kicker"
            ? "dive"
            : "kick",
        zone: "C",
      },
    }[slug];
    const before = structuredClone(m.save());
    m.receive(
      frame.parse({
        type: "input",
        generation: 1,
        seq: 1,
        round: m.state?.round,
        revision: 0,
        at: 0,
        action,
      }),
      isMotionAction(action),
    );
    vi.advanceTimersByTime(100);
    expect(m.state?.revision).toBe(1);
    expect(m.save()).toEqual(before);
    const restore = new Match(slug, "p1", 2, send, () => {}, mod, structuredClone(m.save()));
    restore.start();
    restore.receive(
      frame.parse({
        type: "input",
        generation: 2,
        seq: 1,
        round: restore.state?.round,
        revision: 0,
        at: 0,
        action,
      }),
      isMotionAction(action),
    );
    vi.advanceTimersByTime(100);
    expect(restore.state?.revision).toBe(1);
    restore.stop();
    if (slug === "bow-rush" || slug === "castle-smash") {
      m.receive(
        frame.parse({
          type: "input",
          generation: 1,
          seq: 2,
          round: m.state?.round,
          revision: 0,
          at: 0,
          action: slug === "bow-rush" ? { type: "release" } : { type: "charge", on: false },
        }),
        false,
      );
    }
    vi.advanceTimersByTime(50000);
    expect(m.save()?.checkpoint.tick).toBeGreaterThan(before?.checkpoint.tick ?? 0);
  } finally {
    m.stop();
    vi.useRealTimers();
  }
});
