import { createRng } from "@web-games/kit";
import {
  initialState,
  moveToken,
  type SnakesView,
  core as snakesLaddersCore,
  view as snakesView,
} from "@web-games/two-player-core/games/67-snakes-ladders";
import { render } from "preact";
import { afterEach, describe, expect, it } from "vitest";
import { click, game, type Harness, mountApp, settle } from "../../../test/helpers";
import type { SeatProps } from "../../catalog";
import { createFeel } from "../../feel";
import { game as snakesGame } from "./index";
import { namesFor, SnakesSeat, statusText } from "./SnakesSeat";

const entry = game(67, "CD", {
  slug: "snakes-ladders",
  name: "Snakes & Ladders",
  load: () => import("./index").then((m) => ({ game: m.game })),
});

let app: Harness | null = null;
afterEach(() => {
  app = null;
  document.body.replaceChildren();
});

const q = (id: string): HTMLElement | null =>
  app?.host.querySelector<HTMLElement>(`[data-testid='${id}']`) ?? null;
const text = (id: string): string | undefined => q(id)?.textContent ?? undefined;
const wait = (ms: number): Promise<void> => new Promise((resolve) => setTimeout(resolve, ms));

const play = async (mode: "friend" | "bot", level: 1 | 2 | 3 | null = null, still = true) => {
  app = await mountApp({ games: [entry] });
  if (still) await app.services.settings.update((s) => ({ ...s, reducedMotion: true }));
  app.services.router.push("play", { slug: "snakes-ladders", mode, level, seed: 5 });
  await settle();
  await settle();
  const harness = app;
  harness.frames(190);
  await settle();
  return harness;
};

const roller = (): "p1" | "p2" | null =>
  q("roll-p1")?.hasAttribute("disabled") === false
    ? "p1"
    : q("roll-p2")?.hasAttribute("disabled") === false
      ? "p2"
      : null;

describe("view contract", () => {
  it("exports the game module the catalog loads", () => {
    expect(snakesGame.core).toBe(snakesLaddersCore);
    expect(snakesGame.Seat).toBe(SnakesSeat);
  });
});

describe("Snakes & Ladders: vs Friend", () => {
  it("draws the whole board upright in both seats, top seat in the rotated face", async () => {
    await play("friend");
    for (const seat of ["p1", "p2"] as const) {
      const face = app?.host.querySelector(`[data-seat='${seat}'] .duo-face--${seat}`);
      expect(face?.querySelectorAll(".sl-cell")).toHaveLength(100);
      expect(face?.querySelectorAll(".sl-ladder")).toHaveLength(8);
      expect(face?.querySelectorAll(".sl-snake")).toHaveLength(8);
      expect(face?.querySelector("[data-testid='board']")).not.toBeNull();
    }
    const first = roller();
    expect(first).not.toBeNull();
    const other = first === "p1" ? "p2" : "p1";
    expect(q(`roll-${other}`)?.hasAttribute("disabled")).toBe(true);
    expect(text(`status-${first}`)).toBe("Red's roll");
  });

  it("a roll moves the token, shows the die and hands the turn to the other seat", async () => {
    const harness = await play("friend");
    const first = roller() ?? "p1";
    const other = first === "p1" ? "p2" : "p1";
    click(q(`roll-${first}`));
    await settle();
    const roll = Number(q(`die-${first}`)?.dataset.roll);
    expect(roll).toBeGreaterThanOrEqual(1);
    expect(roll).toBeLessThanOrEqual(6);
    expect(q(`die-${other}`)?.dataset.roll).toBe(String(roll));
    expect(text(`places-${first}`)).not.toContain("You start");
    expect(Number(q(`token-${first}`)?.dataset.square)).toBeGreaterThan(0);
    expect(roller()).toBe(other);
    expect(harness.buzzed).toContain("impact:light");
  });

  it("alternates seats until a race is won and the shell shows the result", async () => {
    const harness = await play("friend");
    let guard = 0;
    while (guard < 300 && q("match")?.dataset.phase === "playing") {
      guard += 1;
      const seat = roller();
      if (seat) click(q(`roll-${seat}`));
      await settle();
      harness.frames(2);
    }
    expect(q("match")?.dataset.phase).toBe("round-end");
    const winner = ["p1", "p2"].find((s) => Number(q(`token-${s}`)?.dataset.square) >= 100);
    expect(winner).toBeDefined();
    expect(text("status-p1")).toMatch(/reached 100/);
    expect(q("roll-p1")?.hasAttribute("disabled")).toBe(true);
  });

  it("hops the token square by square when motion is allowed", async () => {
    await play("friend", null, false);
    const first = roller() ?? "p1";
    click(q(`roll-${first}`));
    await settle();
    // While walking, no seat can roll.
    expect(roller()).toBeNull();
    expect(q(`token-${first}`)?.dataset.square).not.toBeUndefined();
    await wait(1900);
    expect(roller()).not.toBeNull();
    expect(Number(q(`token-${first}`)?.dataset.square)).toBeGreaterThan(0);
  });
});

describe("Snakes & Ladders: vs Bot", () => {
  it.each([
    1, 2, 3,
  ] as const)("seat 2 is the bot at level %i and rolls by itself", async (level) => {
    const harness = await play("bot", level);
    expect(q("roll-p2")?.hasAttribute("disabled")).toBe(true);
    expect(text("roll-p2")).toBe("Bot rolls");
    expect(q("zone-p2")?.dataset.disabled).toBe("true");
    if (roller() === "p1") {
      click(q("roll-p1"));
      await settle();
    }
    // Level 1 waits 1.4 s (84 steps); allow for it.
    for (let i = 0; i < 12 && Number(q("token-p2")?.dataset.square) === 0; i += 1) {
      harness.frames(20);
      await settle();
    }
    expect(Number(q("token-p2")?.dataset.square)).toBeGreaterThan(0);
    expect(q("pass-device")).toBeNull();
  });
});

describe("Snakes & Ladders: the seat view on its own", () => {
  const props = (
    view: SnakesView,
    reducedMotion = true,
  ): SeatProps<SnakesView, { type: "roll" }> => ({
    seat: "p1",
    view,
    phase: "playing",
    mode: "friend",
    isBot: false,
    scores: { p1: 0, p2: 0 },
    submit: () => true,
    size: { width: 390, height: 380 },
    feel: createFeel({
      audio: { play: () => true },
      haptics: { impact: () => undefined, notify: () => undefined, selection: () => undefined },
      settings: () => ({ sound: false, haptics: false, reducedMotion }),
      rng: createRng(2),
    }),
    reducedMotion,
  });
  const fresh = () => initialState("p1");

  it("walks a ladder: hops over the squares, then climbs", async () => {
    const host = document.createElement("div");
    document.body.append(host);
    const before = snakesView(fresh(), "p1");
    render(<SnakesSeat {...props(before, false)} />, host);
    const move = moveToken("p1", 0, 3);
    expect(move.jump?.kind).toBe("ladder");
    const after: SnakesView = {
      ...before,
      tokens: { p1: 24, p2: 0 },
      lastMove: move,
      lastRoll: 3,
      rolls: 1,
      turn: "p2",
    };
    render(<SnakesSeat {...props(after, false)} />, host);
    const square = () =>
      host.querySelector("[data-testid='token-p1']")?.getAttribute("data-square");
    expect(square()).toBe("0");
    expect(host.querySelector("[data-testid='status-p1']")?.textContent).toBe(
      "Red rolled 3: ladder up to 24",
    );
    await wait(520);
    expect(square()).toBe("3");
    await wait(900);
    expect(square()).toBe("24");
  });

  it("slides down a snake and shows where", () => {
    const move = moveToken("p2", 95, 4);
    expect(move.jump?.kind).toBe("snake");
    const view = {
      ...snakesView(fresh(), "p1"),
      lastMove: move,
      rolls: 5,
      tokens: { p1: 0, p2: 58 },
    };
    const friend = namesFor("p1", false, "friend");
    expect(statusText(view, true, true, friend)).toBe("Blue rolled 4: snake down to 58");
    expect(statusText({ ...view, winner: "p2" }, true, false, friend)).toBe("Blue reached 100");
    expect(statusText(view, false, false, friend)).toBe("Get ready");
    expect(statusText(view, true, true, namesFor("p1", false, "bot"))).toBe(
      "Bot rolled 4: snake down to 58",
    );
    const botSeat = { ...view, you: "p2" as const, turn: "p1" as const };
    expect(statusText(botSeat, true, false, namesFor("p2", true, "bot"))).toBe("Your roll");
    expect(statusText({ ...botSeat, winner: "p1" }, true, false, namesFor("p2", true, "bot"))).toBe(
      "You reached 100!",
    );
  });

  it("puts the tokens on the squares the rules say, including a shared square", () => {
    const host = document.createElement("div");
    document.body.append(host);
    const view = { ...snakesView(fresh(), "p1"), tokens: { p1: 45, p2: 45 } };
    render(<SnakesSeat {...props(view)} />, host);
    const tokens = host.querySelectorAll("[data-testid^='token-']");
    expect(tokens).toHaveLength(2);
    const where = [...tokens].map((t) => (t as HTMLElement).style.transform);
    expect(where[0]).not.toBe(where[1]);
  });
});
