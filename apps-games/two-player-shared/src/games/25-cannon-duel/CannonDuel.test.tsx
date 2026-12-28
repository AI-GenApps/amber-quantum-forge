import { createRng } from "@web-games/kit";
import {
  core as cannonDuelCore,
  view as cannonView,
  initialState,
} from "@web-games/two-player-core/games/25-cannon-duel";
import { render } from "preact";
import { afterEach, describe, expect, it } from "vitest";
import { click, game, type Harness, mountApp, settle } from "../../../test/helpers";
import type { SeatProps } from "../../catalog";
import { createFeel } from "../../feel";
import { CannonSeat } from "./CannonSeat";
import { game as cannonGame } from "./index";

const entry = game(25, "AS", {
  slug: "cannon-duel",
  name: "Cliff Cannons",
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

const play = async (mode: "friend" | "bot", level: 1 | 2 | 3 | null = null) => {
  app = await mountApp({ games: [entry] });
  app.services.router.push("play", { slug: "cannon-duel", mode, level, seed: 7 });
  await settle();
  await settle();
  const harness = app;
  harness.frames(190);
  await settle();
  return harness;
};

const enabledSeat = (): "p1" | "p2" | null =>
  q("stop-p1")?.hasAttribute("disabled") === false
    ? "p1"
    : q("stop-p2")?.hasAttribute("disabled") === false
      ? "p2"
      : null;

const tapZone = (seat: "p1" | "p2", clientY: number): void => {
  const zone = q(`zone-${seat}`);
  for (const type of ["pointerdown", "pointerup"]) {
    zone?.dispatchEvent(
      new PointerEvent(type, {
        bubbles: true,
        cancelable: true,
        pointerId: 3,
        clientX: 40,
        clientY,
      }),
    );
  }
};

describe("view contract", () => {
  it("exports the game module the catalog loads, with the core and a seat view", () => {
    expect(cannonGame.core.id).toBe("25-cannon-duel");
    expect(cannonGame.core).toBe(cannonDuelCore);
    expect(cannonGame.Seat).toBe(CannonSeat);
  });
});

describe("Cliff Cannons: vs Friend", () => {
  it("draws an upright arena in both seats, the top one in the rotated face", async () => {
    await play("friend");
    expect(
      app?.host.querySelector("[data-seat='p2'] .duo-face--p2 [data-testid='arena']"),
    ).not.toBeNull();
    expect(
      app?.host.querySelector("[data-seat='p1'] .duo-face--p1 [data-testid='arena']"),
    ).not.toBeNull();
    expect(q("cannon-p1")?.dataset.phase).toBe("playing");
    const shooter = enabledSeat();
    expect(shooter).not.toBeNull();
    const other = shooter === "p1" ? "p2" : "p1";
    expect(q(`stop-${other}`)?.hasAttribute("disabled")).toBe(true);
    expect(q(`cannon-${other}`)?.querySelector(".cd-bars--idle")).not.toBeNull();
    expect(text(`status-${shooter}`)).toBe("Stop the angle");
    expect(q("wind-gauge")).not.toBeNull();
  });

  it("two stops lock the angle, then the power, and fire a shell", async () => {
    const harness = await play("friend");
    const shooter = enabledSeat() ?? "p1";
    harness.frames(20);
    click(q(`stop-${shooter}`));
    await settle();
    expect(q(`cannon-${shooter}`)?.dataset.stage).toBe("power");
    expect(text("value-angle")).not.toBe("--");
    harness.frames(15);
    click(q(`stop-${shooter}`));
    await settle();
    expect(q(`cannon-${shooter}`)?.dataset.stage).toBe("flight");
    harness.frames(10);
    await settle();
    expect(q("shell")).not.toBeNull();
    expect(harness.buzzed).toContain("impact:light");
    // The shell lands, the turn passes to the other seat.
    for (let i = 0; i < 40 && enabledSeat() !== (shooter === "p1" ? "p2" : "p1"); i += 1) {
      harness.frames(20);
      await settle();
      if (q(`cannon-${shooter}`)?.dataset.stage === "over") break;
    }
    expect(q("shell")).toBeNull();
  });

  it("a tap in the lower half of the seat locks the bar, one in the upper half does not", async () => {
    const harness = await play("friend");
    const shooter = enabledSeat() ?? "p1";
    harness.frames(10);
    if (shooter === "p1") {
      tapZone("p1", 20);
      await settle();
      expect(q("cannon-p1")?.dataset.stage).toBe("angle");
      tapZone("p1", 300);
      await settle();
      expect(q("cannon-p1")?.dataset.stage).toBe("power");
    } else {
      click(q("stop-p2"));
      await settle();
      expect(q("cannon-p2")?.dataset.stage).toBe("power");
    }
  });

  it("ignores a stop from the waiting seat", async () => {
    await play("friend");
    const shooter = enabledSeat() ?? "p1";
    const other = shooter === "p1" ? "p2" : "p1";
    click(q(`stop-${other}`));
    await settle();
    expect(q(`cannon-${other}`)?.dataset.stage).toBe("angle");
    expect(
      app?.host.querySelectorAll("[data-testid='bar-angle'][data-state='locked']"),
    ).toHaveLength(0);
  });
});

describe("Cliff Cannons: vs Bot", () => {
  it.each([
    1, 2, 3,
  ] as const)("seat 2 is the bot at level %i and takes its shot by itself", async (level) => {
    const harness = await play("bot", level);
    expect(q("stop-p2")?.hasAttribute("disabled")).toBe(true);
    expect(text("stop-p2")).toContain("Bot");
    expect(q("zone-p2")?.dataset.disabled).toBe("true");
    let guard = 0;
    // The human shoots when it is their turn; otherwise time passes for the bot.
    let humanShots = 0;
    let botLocked = false;
    while (guard < 400 && !botLocked) {
      guard += 1;
      if (enabledSeat() === "p1" && humanShots < 1) {
        click(q("stop-p1"));
        harness.frames(5);
        click(q("stop-p1"));
        humanShots += 1;
      }
      harness.frames(10);
      await settle();
      if (q("cannon-p2")?.dataset.stage === "angle" || q("cannon-p2")?.dataset.stage === "power") {
        const value = text("value-power");
        const stage = q("cannon-p2")?.dataset.stage;
        if (stage === "power" || (value !== undefined && value !== "--")) botLocked = true;
      }
      if (q("cannon-p2")?.dataset.stage === "over") break;
    }
    expect(humanShots).toBe(1);
    expect(botLocked || q("cannon-p2")?.dataset.stage === "over").toBe(true);
  });
});

describe("Cliff Cannons: the seat view on its own", () => {
  const seatProps = (
    seat: "p1" | "p2",
    state = initialState({
      seed: 1,
      options: {},
      rng: createRng(1),
      firstSeat: "p1",
      mode: "friend",
      level: null,
    }),
    reducedMotion = false,
  ): SeatProps<ReturnType<typeof cannonView>, { type: "stop" }> => ({
    seat,
    view: cannonView(state, seat),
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
  const mountSeat = (props: ReturnType<typeof seatProps>): HTMLElement => {
    const host = document.createElement("div");
    document.body.append(host);
    render(<CannonSeat {...props} />, host);
    return host;
  };

  it("draws a burst on the cannon that was hit, still when motion is reduced", () => {
    const state = {
      ...initialState({
        seed: 1,
        options: {},
        rng: createRng(1),
        firstSeat: "p1",
        mode: "friend",
        level: null,
      }),
      stage: "over" as const,
      winner: "p1" as const,
    };
    const lively = mountSeat(seatProps("p1", state, false));
    expect(lively.querySelector("[data-testid='burst']")?.getAttribute("class")).toBe("cd-burst");
    expect(lively.textContent).toContain("Direct hit!");
    const still = mountSeat(seatProps("p2", state, true));
    expect(still.querySelector("[data-testid='burst']")?.getAttribute("class")).toContain(
      "cd-burst--still",
    );
    expect(still.textContent).toContain("Blue was hit");
  });

  it("shows the crater from an earlier miss and the wind in the seat's own direction", () => {
    const state = {
      ...initialState({
        seed: 1,
        options: {},
        rng: createRng(1),
        firstSeat: "p1",
        mode: "friend",
        level: null,
      }),
      craters: [30],
      wind: { accel: 3 },
    };
    const own = mountSeat(seatProps("p1", state));
    expect(own.querySelectorAll("[data-testid='crater']")).toHaveLength(1);
    expect(own.querySelector("[data-testid='wind-gauge']")?.getAttribute("data-direction")).toBe(
      "1",
    );
    const other = mountSeat(seatProps("p2", state));
    expect(other.querySelector("[data-testid='wind-gauge']")?.getAttribute("data-direction")).toBe(
      "-1",
    );
    expect(other.querySelector("[data-testid='crater']")?.getAttribute("cx")).toBe("70");
  });
});
