import { afterEach, describe, expect, it } from "vitest";
import { defineGame, type GameEntry } from "../../two-player-shared/src/catalog";
import { SANDBOX_ENTRIES } from "../../two-player-shared/src/shell/sandbox";
import { TapSeat } from "../../two-player-shared/src/shell/sandbox/TapView";
import { tapCore } from "../../two-player-shared/src/shell/sandbox/tap";
import { click, type Harness, mountApp, settle } from "./helpers";

let app: Harness | null = null;
afterEach(() => {
  sessionStorage.removeItem("duo.developerMode");
  app = null;
  document.body.replaceChildren();
});

const q = (id: string): HTMLElement | null =>
  app?.host.querySelector<HTMLElement>(`[data-testid='${id}']`) ?? null;
const text = (id: string): string | undefined => q(id)?.textContent ?? undefined;
const phase = (): string | null | undefined => q("match")?.getAttribute("data-phase");

const play = async (slug: string, mode: "friend" | "bot", level: 1 | 2 | 3 | null = null) => {
  app = await mountApp({ sandbox: SANDBOX_ENTRIES });
  app.services.router.push("play", { slug, mode, level, seed: 11 });
  await settle();
  await settle();
  return app;
};

const tap = (seat: "p1" | "p2", id = 1): void => {
  q(`zone-${seat}`)?.dispatchEvent(
    new PointerEvent("pointerdown", {
      bubbles: true,
      cancelable: true,
      pointerId: id,
      clientX: 5,
      clientY: 5,
    }),
  );
  q(`zone-${seat}`)?.dispatchEvent(
    new PointerEvent("pointerup", {
      bubbles: true,
      cancelable: true,
      pointerId: id,
      clientX: 5,
      clientY: 5,
    }),
  );
};

describe("play screen: split screen and countdown", () => {
  it("shows both seats, the centre strip and a countdown for each seat", async () => {
    const { host } = await play("sandbox-tap", "friend");
    expect(q("split-screen")).not.toBeNull();
    expect(host.querySelector("[data-seat='p2'] .duo-face--p2")).not.toBeNull();
    expect(q("center-strip")).not.toBeNull();
    expect(phase()).toBe("countdown");
    expect(q("overlay-p1")?.getAttribute("data-kind")).toBe("countdown");
    expect(q("overlay-p2")?.getAttribute("data-kind")).toBe("countdown");
    expect(text("overlay-p1")).toContain("2");
  });

  it("starts playing when the countdown ends and flashes Go", async () => {
    const harness = await play("sandbox-tap", "friend");
    harness.frames(95);
    await settle();
    expect(phase()).toBe("playing");
    expect(q("overlay-p1")?.getAttribute("data-kind")).toBe("go");
    harness.frames(60);
    await settle();
    expect(q("overlay-p1")).toBeNull();
  });
});

describe("play screen: how-to hints", () => {
  it("keeps hints on for the countdown and the first seconds of each round only", async () => {
    const harness = await play("sandbox-tap", "friend");
    const hints = () => q("match")?.getAttribute("data-hints");
    expect(hints()).toBe("on");
    harness.frames(95);
    await settle();
    expect(hints()).toBe("on");
    harness.frames(300);
    await settle();
    expect(phase()).toBe("playing");
    expect(hints()).toBe("off");
    // A round result is not live play, so its caption shows again.
    for (let i = 0; i < 10; i += 1) tap("p1", i + 1);
    await settle();
    expect(phase()).toBe("round-end");
    expect(hints()).toBe("on");
  });
});

describe("play screen: two players tapping", () => {
  it("counts each seat's taps separately", async () => {
    const harness = await play("sandbox-tap", "friend");
    harness.frames(95);
    await settle();
    tap("p1", 1);
    tap("p2", 2);
    tap("p2", 3);
    await settle();
    expect(text("taps-p1")).toBe("1");
    expect(text("taps-p2")).toBe("2");
  });

  it("plays rounds to a match result, records it on the scoreboard and offers a rematch", async () => {
    const harness = await play("sandbox-tap", "friend");
    for (let round = 0; round < 2; round += 1) {
      harness.frames(95);
      await settle();
      for (let i = 0; i < 10; i += 1) tap("p1", i + 1);
      await settle();
      expect(phase()).toBe("round-end");
      harness.frames(95);
      await settle();
    }
    expect(phase()).toBe("match-end");
    expect(q("overlay-p1")?.getAttribute("data-kind")).toBe("match-end");
    expect(text("overlay-p2")).toContain("Red wins");
    expect(harness.services.scoreboard.get()).toEqual({ p1: 1, p2: 0, draws: 0 });
    click(q("rematch-p1"));
    await settle();
    expect(phase()).toBe("countdown");
    expect(text("score-p1")).toContain("0");
  });

  it("does not count a bot match on the tournament scoreboard", async () => {
    const harness = await play("sandbox-tap", "bot", 3);
    harness.frames(95);
    await settle();
    for (let round = 0; round < 2; round += 1) {
      for (let i = 0; i < 10; i += 1) tap("p1", i + 1);
      await settle();
      harness.frames(95);
      await settle();
      harness.frames(95);
      await settle();
    }
    expect(phase()).toBe("match-end");
    expect(harness.services.scoreboard.get()).toEqual({ p1: 0, p2: 0, draws: 0 });
    expect(text("overlay-p1")).toContain("You win");
  });

  it("takes no touches on the bot's seat", async () => {
    const harness = await play("sandbox-tap", "bot", 1);
    harness.frames(95);
    await settle();
    tap("p2", 5);
    expect(q("zone-p2")?.dataset.downs).toBe("0");
  });
});

describe("play screen: pass the device", () => {
  it("covers the board after a move and waits for the next player", async () => {
    const harness = await play("sandbox-pile", "friend");
    harness.frames(65);
    await settle();
    expect(q("pass-device")).toBeNull();
    click(q("take-p1-3"));
    await settle();
    expect(text("pile-left-p1")).toBe("12");
    const cover = q("pass-device");
    expect(cover?.getAttribute("data-to")).toBe("p2");
    expect(cover?.textContent).toContain("Pass the device to Blue");
    click(q("pass-device-ready"));
    await settle();
    expect(q("pass-device")).toBeNull();
    click(q("take-p2-2"));
    await settle();
    expect(text("pile-left-p2")).toBe("10");
    expect(q("pass-device")?.getAttribute("data-to")).toBe("p1");
  });

  it("never covers the board in a bot match, and the bot moves by itself", async () => {
    const harness = await play("sandbox-pile", "bot", 3);
    harness.frames(65);
    await settle();
    click(q("take-p1-3"));
    await settle();
    expect(q("pass-device")).toBeNull();
    harness.frames(40);
    await settle();
    expect(Number(text("pile-left-p1"))).toBeLessThan(12);
    expect(q("take-p2-1")?.hasAttribute("disabled")).toBe(true);
  });
});

describe("play screen: lifecycle and leaving", () => {
  it("pauses when the app goes to the background and resumes from the banner", async () => {
    const harness = await play("sandbox-tap", "friend");
    harness.frames(95);
    await settle();
    harness.pause();
    await settle();
    expect(q("overlay-p1")?.getAttribute("data-kind")).toBe("paused");
    const before = text("taps-p1");
    harness.frames(30);
    tap("p1", 9);
    await settle();
    expect(text("taps-p1")).toBe(before);
    click(q("resume-p1"));
    await settle();
    expect(q("overlay-p1")?.getAttribute("data-kind")).not.toBe("paused");
  });

  it("answers the back button with a hint instead of leaving the match", async () => {
    const harness = await play("sandbox-tap", "friend");
    expect(harness.back()).toBe(true);
    await settle();
    expect(text("exit-tab")).toContain("Hold to exit");
    expect(harness.services.router.current.name).toBe("play");
  });

  it("explains a game that does not exist", async () => {
    app = await mountApp();
    app.services.router.push("play", { slug: "ghost", mode: "friend", level: null, seed: 1 });
    await settle();
    expect(text("play-status")).toContain('No game called "ghost"');
  });

  it("shows the feel: sound and buzz for the countdown, none when muted", async () => {
    const harness = await play("sandbox-tap", "friend");
    expect(harness.audioPlayed).toContain("tick");
    expect(harness.buzzed).toContain("selection");
    harness.audioPlayed.length = 0;
    await harness.services.settings.update((s) => ({ ...s, sound: false }));
    harness.frames(95);
    await settle();
    expect(harness.audioPlayed).toEqual([]);
  });
});

describe("play screen: a game that throws", () => {
  const broken: GameEntry = {
    id: 9999,
    slug: "sandbox-broken",
    name: "Sandbox: Broken",
    archetype: "RT",
    minTouchPoints: 1,
    hasBot: false,
    batch: 0,
    blurb: "Throws on the first step.",
    rules: "Throws on the first step.",
    load: async () => ({
      game: defineGame({
        core: {
          ...tapCore,
          id: "9999-sandbox-broken",
          step: () => {
            throw new Error("the core blew up");
          },
        },
        Seat: TapSeat,
      }),
    }),
  };

  it.each([
    false,
    true,
  ])("keeps error details behind developer mode (%s) and Back goes home", async (developer) => {
    sessionStorage.setItem("duo.developerMode", String(developer));
    app = await mountApp({ sandbox: [broken] });
    app.services.router.push("play", {
      slug: "sandbox-broken",
      mode: "friend",
      level: null,
      seed: 3,
    });
    await settle();
    await settle();
    app.frames(300);
    await settle();
    expect(q("match")).toBeNull();
    expect(q("play-status")?.textContent).toContain("Something went wrong");
    if (developer) expect(q("play-error")?.textContent).toContain("the core blew up");
    else expect(q("play-status")?.textContent).not.toContain("the core blew up");
    click(app.host.querySelector("[data-testid='play-status'] button"));
    await settle();
    expect(app.services.router.current.name).toBe("home");
  });
});
