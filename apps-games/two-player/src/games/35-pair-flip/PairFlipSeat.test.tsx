import { createRng } from "@web-games/kit";
import { core as pairFlipCore } from "@web-games/two-player-core/games/35-pair-flip";
import { createMatchRunner } from "@web-games/two-player-core/match";
import { afterEach, describe, expect, it } from "vitest";
import { type Harness, game as makeEntry, mountApp, settle } from "../../../test/helpers";
import { game } from "./index";

const SEED = 9;
let app: Harness | null = null;
afterEach(() => {
  app = null;
  document.body.replaceChildren();
});

const q = (id: string): HTMLElement | null =>
  app?.host.querySelector<HTMLElement>(`[data-testid='${id}']`) ?? null;
const button = (seat: "p1" | "p2", pos: number): HTMLButtonElement => {
  const card = q(`card-${seat}-${pos}`);
  if (!card) throw new Error(`no card ${pos} in ${seat}`);
  return card as HTMLButtonElement;
};
const state = (seat: "p1" | "p2", pos: number): string | null =>
  button(seat, pos).getAttribute("data-state");
const turnOf = (seat: "p1" | "p2"): string | null =>
  q(`pf-${seat}`)?.getAttribute("data-turn") ?? null;
const sleep = (ms: number): Promise<void> => new Promise((resolve) => setTimeout(resolve, ms));

/** The first round's layout and first seat, from a second runner on the same seed (a test may read the whole state). */
const shadow = (mode: "friend" | "bot") => {
  const runner = createMatchRunner({
    core: pairFlipCore,
    seed: SEED,
    mode,
    level: 3,
    makeRng: createRng,
  });
  runner.begin();
  const game0 = runner.state().game;
  if (!game0) throw new Error("no state");
  return { layout: game0.layout, first: game0.turn };
};

/** Two positions holding different symbols, and two holding the same one. */
const pickPositions = (layout: readonly number[]) => {
  const same = layout.findIndex((symbol, pos) => layout.indexOf(symbol) !== pos);
  return {
    pairA: layout.indexOf(layout[same] as number),
    pairB: same,
    diffA: 0,
    diffB: layout.findIndex((symbol) => symbol !== layout[0]),
  };
};

const play = async (mode: "friend" | "bot", level: 1 | 2 | 3 | null = null): Promise<Harness> => {
  const entry = makeEntry(35, "CD", {
    slug: "pair-flip",
    name: "Pair Flip",
    load: async () => ({ game }),
  });
  app = await mountApp({ sandbox: [entry] });
  app.services.router.push("play", { slug: "pair-flip", mode, level, seed: SEED });
  await settle();
  await settle();
  app.frames(200);
  await settle();
  return app;
};

describe("Pair Flip view, vs Friend", () => {
  it("draws the same 4 by 5 table in both seats, the top copy turned half a turn", async () => {
    await play("friend");
    const { first } = shadow("friend");
    const waiting = first === "p1" ? "p2" : "p1";
    expect(app?.host.querySelectorAll("[data-testid^='card-p1-']")).toHaveLength(20);
    expect(app?.host.querySelectorAll("[data-testid^='card-p2-']")).toHaveLength(20);
    expect(
      app?.host.querySelector("[data-seat='p2'] .duo-face--p2 [data-testid='pf-p2']"),
    ).not.toBeNull();
    expect(state("p1", 0)).toBe("down");
    expect(turnOf(first)).toBe("yours");
    expect(q(`pf-${waiting}`)?.className).toContain("pf--waiting");
    expect(button(waiting, 0).disabled).toBe(true);
    expect(button(first, 0).disabled).toBe(false);
  });

  it("turns a tapped card face up in both copies and refuses it a second time", async () => {
    await play("friend");
    const { first } = shadow("friend");
    button(first, 3).click();
    await settle();
    expect(state("p1", 3)).toBe("up");
    expect(state("p2", 3)).toBe("up");
    expect(button(first, 3).hasAttribute("data-symbol")).toBe(true);
    expect(button(first, 3).disabled).toBe(true);
    // Cards still face down carry no symbol in the drawing.
    expect(button(first, 4).hasAttribute("data-symbol")).toBe(false);
  });

  it("passes the turn after a mismatch, keeps the cards on show and blocks taps for a second", async () => {
    await play("friend");
    const { layout, first } = shadow("friend");
    const { diffA, diffB } = pickPositions(layout);
    const other = first === "p1" ? "p2" : "p1";
    button(first, diffA).click();
    await settle();
    button(first, diffB).click();
    await settle();
    expect(turnOf(other)).toBe("yours");
    expect(state(other, diffA)).toBe("up");
    expect(state(other, diffB)).toBe("up");
    const spare = layout.findIndex((_, pos) => pos !== diffA && pos !== diffB);
    expect(button(other, spare).disabled).toBe(true);
    await sleep(1100);
    expect(button(other, spare).disabled).toBe(false);
  });

  it("claims a pair for the mover, who then goes again", async () => {
    await play("friend");
    const { layout, first } = shadow("friend");
    const { pairA, pairB } = pickPositions(layout);
    button(first, pairA).click();
    await settle();
    button(first, pairB).click();
    await settle();
    expect(state("p1", pairA)).toBe("claimed");
    expect(state("p2", pairB)).toBe("claimed");
    expect(turnOf(first)).toBe("yours");
    expect(q(`pf-pairs-${first}`)?.textContent).toBe("1 pairs");
    expect(button(first, pairA).disabled).toBe(true);
  });
});

describe("Pair Flip view, vs Bot", () => {
  it("gives the bot's seat no taps and lets the bot flip through the same actions", async () => {
    const harness = await play("bot", 3);
    const { layout } = shadow("bot");
    expect(button("p2", 0).disabled).toBe(true);
    // If the bot starts the round, let it play its attempt first.
    for (let i = 0; i < 80 && turnOf("p1") !== "yours"; i += 1) {
      harness.frames(30);
      await settle();
    }
    expect(turnOf("p1")).toBe("yours");
    // The player flips two cards that differ; the turn goes to the bot, which plays an attempt.
    const free = (pos: number) => state("p1", pos) === "down";
    const a = layout.findIndex((_, pos) => free(pos));
    const b = layout.findIndex((symbol, pos) => pos !== a && free(pos) && symbol !== layout[a]);
    button("p1", a).click();
    await settle();
    button("p1", b).click();
    await settle();
    const attempts = Number(q("pf-p1")?.getAttribute("data-attempts"));
    expect(turnOf("p2")).toBe("yours");
    for (let i = 0; i < 80 && turnOf("p1") !== "yours"; i += 1) {
      harness.frames(30);
      await settle();
    }
    expect(Number(q("pf-p1")?.getAttribute("data-attempts"))).toBeGreaterThan(attempts);
  });
});

describe("Pair Flip view, settings", () => {
  it("drops the flip animation under reduced motion", async () => {
    app = await mountApp({
      sandbox: [makeEntry(35, "CD", { slug: "pair-flip", load: async () => ({ game }) })],
      systemReducedMotion: () => true,
    });
    app.services.router.push("play", {
      slug: "pair-flip",
      mode: "friend",
      level: null,
      seed: SEED,
    });
    await settle();
    await settle();
    expect(q("pf-p1")?.className).toContain("pf--still");
  });
});
