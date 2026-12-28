import { afterEach, describe, expect, it } from "vitest";
import { type Harness, mountApp, settle } from "../../../test/helpers";

let app: Harness | null = null;
afterEach(() => {
  app = null;
  document.body.replaceChildren();
});

const entry = {
  id: 37,
  slug: "rock-paper-scissors",
  name: "Rock Paper Scissors",
  archetype: "RT" as const,
  minTouchPoints: 2,
  hasBot: true,
  batch: 1,
  blurb: "Pick before the hands stop.",
  rules: "Lock a choice before the third beat. First to three wins.",
  load: () => import("./index"),
};

const q = (id: string): HTMLElement | null =>
  app?.host.querySelector<HTMLElement>(`[data-testid='${id}']`) ?? null;
const text = (id: string): string => q(id)?.textContent ?? "";
const press = (seat: "p1" | "p2", pick: string): void => {
  const button = q(`rps-${pick}-${seat}`);
  if (!button) throw new Error(`no ${pick} button for ${seat}`);
  button.click();
};

const play = async (mode: "friend" | "bot", level: 1 | 2 | 3 | null = null) => {
  app = await mountApp({ games: [entry] });
  app.services.router.push("play", { slug: "rock-paper-scissors", mode, level, seed: 6 });
  for (let i = 0; i < 20 && !q("match"); i += 1) await settle();
  await settle();
  app.frames(190);
  await settle();
  return app;
};

describe("37 Rock Paper Scissors view", () => {
  it("vs Friend: both seats lock a choice, nothing shows which, then both are revealed", async () => {
    const harness = await play("friend");
    expect(q("match")?.getAttribute("data-phase")).toBe("playing");
    expect(harness.host.querySelector("[data-seat='p2'] .duo-face--p2 .rps-row")).not.toBeNull();
    expect(q("rps-beat-p1")?.textContent).toBe("3");
    for (const pick of ["rock", "paper", "scissors"]) {
      expect(q(`rps-${pick}-p1`)?.hasAttribute("disabled")).toBe(false);
      expect(q(`rps-${pick}-p2`)?.hasAttribute("disabled")).toBe(false);
    }

    press("p1", "rock");
    await settle();
    expect(text("rps-status-p1")).toBe("Locked in");
    expect(text("rps-rival-p2")).toContain("locked in");
    expect(text("rps-rival-p1")).toContain("is choosing");
    expect(q("rps-rock-p1")?.hasAttribute("disabled")).toBe(true);
    expect(harness.host.querySelector("[data-picked='true']")).toBeNull();
    expect(q("rps-reveal-p2")).toBeNull();

    press("p2", "scissors");
    await settle();
    harness.frames(130);
    await settle();
    expect(q("rps-you-p1")?.dataset.pick).toBe("rock");
    expect(q("rps-rival-p1")?.dataset.pick).toBe("scissors");
    expect(q("rps-you-p2")?.dataset.pick).toBe("scissors");
    expect(text("rps-status-p1")).toBe("Red wins the throw");
    expect(text("rps-status-p2")).toBe("Red wins the throw");

    harness.frames(75);
    await settle();
    expect(q("match")?.getAttribute("data-phase")).toBe("round-end");
    expect(text("score-p1")).toContain("1");
  });

  it("vs Friend: a tied throw is thrown again inside the same round", async () => {
    const harness = await play("friend");
    press("p1", "paper");
    press("p2", "paper");
    await settle();
    harness.frames(130);
    await settle();
    expect(text("rps-status-p1")).toBe("Again!");
    harness.frames(75);
    await settle();
    expect(q("match")?.getAttribute("data-phase")).toBe("playing");
    expect(text("rps-status-p1")).toBe("Again! Pick one");
    expect(q("rps-beat-p1")?.textContent).toBe("3");
  });

  it("vs Bot: the player's choice shows on their half, the bot seat takes no input and picks by itself", async () => {
    const harness = await play("bot", 3);
    expect(q("zone-p2")?.getAttribute("data-disabled")).toBe("true");
    expect(q("rps-rock-p2")?.hasAttribute("disabled")).toBe(true);
    expect(text("rps-status-p2")).toBe("Bot is choosing");
    press("p1", "paper");
    await settle();
    expect(q("rps-paper-p1")?.dataset.picked).toBe("true");
    expect(q("rps-rock-p1")?.dataset.picked).toBe("false");
    harness.frames(130);
    await settle();
    expect(q("rps-you-p1")?.dataset.pick).toBe("paper");
    expect(["rock", "paper", "scissors"]).toContain(q("rps-rival-p1")?.dataset.pick);
    expect(q("rps-reveal-p1")).not.toBeNull();
  });

  it("vs Bot: a player who never picks loses the throw to a bot that did", async () => {
    const harness = await play("bot", 3);
    harness.frames(130);
    await settle();
    expect(q("rps-you-p1")?.dataset.pick).toBe("none");
    expect(text("rps-status-p1")).toBe("Bot wins the throw");
  });

  it("stops the beat animation when reduced motion is on", async () => {
    app = await mountApp({ games: [entry], systemReducedMotion: () => true });
    app.services.router.push("play", {
      slug: "rock-paper-scissors",
      mode: "friend",
      level: null,
      seed: 6,
    });
    for (let i = 0; i < 20 && !q("rps-seat-p1"); i += 1) await settle();
    expect(q("rps-seat-p1")?.classList.contains("rps-seat--still")).toBe(true);
  });
});
