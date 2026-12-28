import { afterEach, describe, expect, it } from "vitest";
import { type Harness, game as makeEntry, mountApp, settle } from "../../../test/helpers";
import { game } from "./index";
import { handPose, labelFor, SLAP_REACH } from "./scene";

let app: Harness | null = null;
afterEach(() => {
  app = null;
  document.body.replaceChildren();
});

const q = (id: string): HTMLElement | null =>
  app?.host.querySelector<HTMLElement>(`[data-testid='${id}']`) ?? null;

const tap = (seat: "p1" | "p2", id = 1): void => {
  for (const type of ["pointerdown", "pointerup"]) {
    q(`zone-${seat}`)?.dispatchEvent(
      new PointerEvent(type, {
        bubbles: true,
        cancelable: true,
        pointerId: id,
        clientX: 9,
        clientY: 9,
      }),
    );
  }
};

const play = async (
  mode: "friend" | "bot",
  level: 1 | 2 | 3 | null = null,
  options: { reduced?: boolean; seed?: number } = {},
): Promise<Harness> => {
  const entry = makeEntry(34, "RT", {
    slug: "palm-slap",
    name: "Palm Slap",
    minTouchPoints: 2,
    load: async () => ({ game }),
  });
  app = await mountApp({
    games: [entry],
    ...(options.reduced ? { systemReducedMotion: () => true } : {}),
  });
  app.services.router.push("play", { slug: "palm-slap", mode, level, seed: options.seed ?? 7 });
  await settle();
  await settle();
  app.frames(200);
  await settle();
  return app;
};

/** Runs frames until the exchange is live (the ready beat is half a second). */
const untilLive = async (): Promise<void> => {
  for (let i = 0; i < 60 && q("palm-p1")?.dataset.phase !== "live"; i += 1) {
    app?.frames(2);
    await settle();
  }
  expect(q("palm-p1")?.dataset.phase).toBe("live");
};

const seatWithRole = (role: "attacker" | "defender"): "p1" | "p2" =>
  q("palm-p1")?.dataset.role === role ? "p1" : "p2";

const score = (seat: "p1" | "p2"): number =>
  Number(q(`palm-score-mine-${seat}`)?.querySelector(".duo-hud__value")?.textContent ?? "NaN");

describe("palm slap view: scene maths", () => {
  const view = {
    you: "p1",
    tick: 0,
    phase: "live",
    role: "attacker",
    t: 5,
    ringLeft: 0.9,
    slapAt: 0,
    dodgeAt: null,
    flight: 0.5,
    dodgeActive: false,
    canAct: false,
    scores: { p1: 0, p2: 0 },
    exchange: 1,
    verdict: null,
    scorer: null,
    winner: null,
  } as const;

  it("moves the slapping hand toward the rival by its flight share", () => {
    const rest = handPose({ ...view, flight: 0 }, "mine");
    const half = handPose(view, "mine");
    expect(rest.y - half.y).toBeCloseTo(SLAP_REACH / 2);
    expect(handPose(view, "rival").slap).toBe(0);
  });

  it("slides the defending hand aside while the dodge holds, mirrored for the rival", () => {
    const defend = { ...view, role: "defender", dodgeActive: true, flight: null } as const;
    const mine = handPose(defend, "mine");
    const theirs = handPose({ ...defend, role: "attacker", dodgeActive: false }, "rival");
    expect(mine.dodged).toBe(true);
    expect(mine.x).toBeGreaterThan(195);
    expect(theirs.dodged).toBe(false);
    const rivalDodges = handPose({ ...view, role: "attacker", dodgeActive: true }, "rival");
    expect(rivalDodges.x).toBeLessThan(195);
  });

  it("names the role while live and the outcome after", () => {
    expect(labelFor({ ...view, slapAt: null }, "playing", false).text).toBe("SLAP!");
    expect(labelFor(view, "playing", false).text).toBe("Slapped!");
    expect(labelFor({ ...view, role: "defender", slapAt: null }, "playing", false).text).toBe(
      "DODGE!",
    );
    expect(labelFor({ ...view, role: "defender" }, "playing", true).text).toBe("Bot dodges");
    const hit = { ...view, phase: "result", verdict: "hit", scorer: "p1" } as const;
    expect(labelFor(hit, "playing", false).text).toBe("Smack! +1");
    expect(labelFor({ ...hit, scorer: "p2" }, "playing", false).text).toBe("Slapped! Blue +1");
  });
});

describe("palm slap view: vs Friend", () => {
  it("shows the hands in both seats, the top copy turned", async () => {
    await play("friend");
    expect(q("palm-p1")).not.toBeNull();
    expect(
      app?.host.querySelector("[data-seat='p2'] .duo-face--p2 [data-testid='palm-p2']"),
    ).not.toBeNull();
    expect(q("palm-hand-me-p1")).not.toBeNull();
    expect(q("palm-hand-rival-p2")).not.toBeNull();
    expect(q("match")?.dataset.phase).toBe("playing");
    expect(q("palm-label-p1")?.textContent).toBe("Get ready");
  });

  it("assigns opposite roles and shows each seat its own call", async () => {
    await play("friend");
    await untilLive();
    const attacker = seatWithRole("attacker");
    const defender = attacker === "p1" ? "p2" : "p1";
    expect(q(`palm-label-${attacker}`)?.textContent).toBe("SLAP!");
    expect(q(`palm-label-${defender}`)?.textContent).toBe("DODGE!");
  });

  it("ignores a tap in the ready beat", async () => {
    await play("friend");
    const attacker = seatWithRole("attacker");
    expect(q("palm-p1")?.dataset.phase).toBe("ready");
    tap(attacker);
    await settle();
    expect(q(`palm-hand-me-${attacker}`)?.dataset.slap).toBe("0.00");
    expect(app?.audioPlayed.filter((id) => id === "tap")).toHaveLength(0);
  });

  it("flies the slap, scores a hit and swaps the roles", async () => {
    await play("friend");
    await untilLive();
    const attacker = seatWithRole("attacker");
    const defender = attacker === "p1" ? "p2" : "p1";
    tap(attacker);
    app?.frames(6);
    await settle();
    expect(q(`palm-label-${attacker}`)?.textContent).toBe("Slapped!");
    expect(Number(q(`palm-hand-me-${attacker}`)?.dataset.slap)).toBeGreaterThan(0);
    expect(Number(q(`palm-hand-rival-${defender}`)?.dataset.slap)).toBeGreaterThan(0);
    app?.frames(10);
    await settle();
    expect(q(`palm-p${attacker === "p1" ? 1 : 2}`)?.dataset.verdict).toBe("hit");
    expect(score(attacker)).toBe(1);
    expect(score(defender)).toBe(0);
    expect(q("palm-burst")).not.toBeNull();
    expect(app?.audioPlayed).toContain("hit");
    // After the result beat the seats swap roles.
    app?.frames(70);
    await settle();
    expect(seatWithRole("attacker")).toBe(defender);
  });

  it("lets a dodge held at the right moment turn the slap into a miss", async () => {
    await play("friend");
    await untilLive();
    const attacker = seatWithRole("attacker");
    const defender = attacker === "p1" ? "p2" : "p1";
    tap(defender);
    app?.frames(2);
    await settle();
    expect(q(`palm-hand-me-${defender}`)?.dataset.dodged).toBe("true");
    expect(q(`palm-hand-rival-${attacker}`)?.dataset.dodged).toBe("true");
    tap(attacker);
    app?.frames(16);
    await settle();
    expect(q(`palm-p${attacker === "p1" ? 1 : 2}`)?.dataset.verdict).toBe("miss");
    expect(score(attacker)).toBe(0);
    expect(score(defender)).toBe(0);
    expect(q("palm-puff")).not.toBeNull();
  });

  it("gives the defender a point when the attacker freezes", async () => {
    await play("friend");
    await untilLive();
    const attacker = seatWithRole("attacker");
    const defender = attacker === "p1" ? "p2" : "p1";
    app?.frames(185);
    await settle();
    expect(q("palm-p1")?.dataset.verdict).toBe("freeze");
    expect(score(defender)).toBe(1);
    expect(q(`palm-ring-${attacker}`)?.dataset.left).toBe("0.00");
  });

  it("takes a second finger in the same seat as no extra action", async () => {
    await play("friend");
    await untilLive();
    const attacker = seatWithRole("attacker");
    tap(attacker, 1);
    tap(attacker, 2);
    app?.frames(20);
    await settle();
    expect(score(attacker)).toBe(1);
  });
});

describe("palm slap view: vs Bot", () => {
  it("leaves the top seat to the bot and still plays the exchange through the core", async () => {
    // a seeded coin picks the first attacker; seed 3 gives the first slap to the player
    await play("bot", 1, { seed: 3 });
    expect(q("zone-p2")?.dataset.disabled).toBe("true");
    await untilLive();
    expect(seatWithRole("attacker")).toBe("p1");
    tap("p1");
    app?.frames(20);
    await settle();
    expect(q("palm-p1")?.dataset.verdict).toBe("hit");
    expect(score("p1")).toBe(1);
    // Next exchange the bot attacks, through the same tap action.
    app?.frames(60);
    await settle();
    await untilLive();
    expect(q("palm-label-p2")?.textContent).toBe("Bot slaps");
    for (let i = 0; i < 80 && q("palm-p1")?.dataset.verdict === ""; i += 1) {
      app?.frames(3);
      await settle();
    }
    expect(q("palm-p1")?.dataset.verdict).toBe("hit");
    expect(score("p2")).toBe(1);
  });
});

describe("palm slap view: reduced motion", () => {
  it("plays the same game without the tap flash or the wiggle", async () => {
    await play("friend", null, { reduced: true });
    expect(q("palm-p1")?.dataset.reduced).toBe("true");
    expect(app?.host.querySelector(".ps-hand--wiggle")).toBeNull();
    await untilLive();
    tap(seatWithRole("attacker"));
    await settle();
    expect(app?.host.querySelector(".ps__pulse--still")).not.toBeNull();
  });
});
