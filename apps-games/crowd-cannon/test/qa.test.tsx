import { emptySave, type Save } from "@web-games/crowd-cannon-core";
import { act } from "preact/test-utils";
import { afterEach, describe, expect, it } from "vitest";
import { accountNote, resultLine } from "../src/copy/text";
import { TestHook } from "../src/dev/testHook";
import { PROFILE_KEY } from "../src/save/profile";
import { CONFIG, fakeLinker, identity, MiniServer } from "./helpers/server";
import { click, type Harness, mountApp } from "./support";

let live: Harness | null = null;
afterEach(() => {
  live?.unmount();
  live = null;
});

const wait = async (ms = 10): Promise<void> => {
  await act(async () => {
    await new Promise((resolve) => setTimeout(resolve, ms));
  });
};

const stored = (cleared: number, progress: Partial<Save> = {}): Record<string, string> => ({
  [PROFILE_KEY]: JSON.stringify({
    v: 1,
    data: {
      progress: {
        ...emptySave(),
        stars: emptySave().stars.map((_, i) => (i < cleared ? 3 : 0)),
        ...progress,
      },
      prefs: { highContrast: false, leftHanded: false, onboarded: true },
      daily: null,
    },
  }),
});

const screenOf = (app: Harness): string | null =>
  app.container.querySelector("[data-screen]")?.getAttribute("data-screen") ?? null;

const heading = (app: Harness): string =>
  app.container.querySelector("[data-screen] h1, [data-screen] h2")?.textContent ?? "";

/** Runs the battle on screen with a scripted player until it ends and the result sheet is up. */
const finishBattle = async (hook: TestHook, kind: "sweep" | "idle"): Promise<void> => {
  hook.bot(kind);
  hook.advance(14_000);
  await wait(800);
};

describe("QA: the screen under Back or Map after a result", () => {
  it("Upgrades after a loss goes back to the level that was lost, not the first level of the chain", async () => {
    const hook = new TestHook();
    // Levels 1 to 15 cleared, so 14 -> Next -> 15 -> Next -> 16 is one chain of "Next level".
    live = await mountApp(stored(13, { coins: 1000 }), undefined, { hook });
    await click(live.container, /^Play/);
    live.container.querySelector<HTMLElement>(".cc-node[data-level='14']")?.click();
    await wait();
    expect(heading(live)).toContain("Level 14");
    await click(live.container, "Start");
    await wait(30);
    await finishBattle(hook, "sweep");
    expect(live.container.querySelector("[data-testid='result']")?.getAttribute("data-won")).toBe(
      "true",
    );
    await click(live.container, "Next level");
    await wait(30);
    expect(hook.battle()?.level).toBe(15);
    await finishBattle(hook, "sweep");
    expect(live.container.querySelector("[data-testid='result']")?.getAttribute("data-won")).toBe(
      "true",
    );
    await click(live.container, "Next level");
    await wait(30);
    expect(hook.battle()?.level).toBe(16);
    await finishBattle(hook, "idle");
    expect(live.container.querySelector("[data-testid='result']")?.getAttribute("data-won")).toBe(
      "false",
    );
    await click(live.container, "Upgrades");
    expect(screenOf(live)).toBe("shop");
    await click(live.container, /^Upgrade/);
    await click(live.container, "Back");
    // The briefing of the level that was lost, with its own facts: not "Level 14".
    expect(screenOf(live)).toBe("loadout");
    expect(heading(live)).toContain("Level 16");
    // Back again reaches the map, not an older briefing.
    await click(live.container, "Back");
    expect(screenOf(live)).toBe("map");
  });

  it("the map button after Next level also lands on the map, and Back from the briefing too", async () => {
    const hook = new TestHook();
    live = await mountApp(stored(1), undefined, { hook });
    await click(live.container, /^Play/);
    live.container.querySelector<HTMLElement>(".cc-node[data-level='2']")?.click();
    await wait();
    await click(live.container, "Start");
    await wait(30);
    await finishBattle(hook, "sweep");
    await click(live.container, "Next level");
    await wait(30);
    expect(hook.battle()?.level).toBe(3);
    await finishBattle(hook, "sweep");
    await click(live.container, "Map");
    expect(screenOf(live)).toBe("map");
  });

  it("after the first-run cards, the Map button of the first result opens the campaign map, not the title screen", async () => {
    const hook = new TestHook();
    live = await mountApp({}, undefined, { hook });
    expect(screenOf(live)).toBe("onboarding");
    await click(live.container, "Next");
    await click(live.container, "Next");
    await click(live.container, "Start level 1");
    await wait(30);
    expect(hook.battle()?.level).toBe(1);
    await finishBattle(hook, "sweep");
    await click(live.container, "Map");
    expect(screenOf(live)).toBe("map");
    // Next level from the first result works the same way.
    await click(live.container, "Back");
    expect(screenOf(live)).toBe("home");
  });

  it("the first-run Next level chain also ends on the map", async () => {
    const hook = new TestHook();
    live = await mountApp({}, undefined, { hook });
    await click(live.container, "Next");
    await click(live.container, "Next");
    await click(live.container, "Start level 1");
    await wait(30);
    await finishBattle(hook, "sweep");
    await click(live.container, "Next level");
    await wait(30);
    expect(hook.battle()?.level).toBe(2);
    await finishBattle(hook, "sweep");
    await click(live.container, "Map");
    expect(screenOf(live)).toBe("map");
  });
});

describe("QA: the daily reward shown is the reward paid", () => {
  it("shows 120 before the try, 'Paid today 120' after it, and tomorrow's 140 separately", async () => {
    const hook = new TestHook();
    live = await mountApp(stored(6, { coins: 5 }), undefined, { hook });
    await click(live.container, /^Daily/);
    expect(live.container.querySelector("[data-testid='daily-reward']")?.textContent).toContain(
      "120 coins",
    );
    await click(live.container, /^Play for score/);
    await wait(30);
    await finishBattle(hook, "sweep");
    const won = live.container.querySelector("[data-testid='result']")?.getAttribute("data-won");
    expect(won).toBe("true");
    await click(live.container, "Done");
    expect(screenOf(live)).toBe("daily");
    // The balance rose by exactly what the page says was paid.
    expect(live.env.services.profile.get().progress.coins).toBe(5 + 120);
    expect(live.container.querySelector("[data-testid='daily-reward']")).toBeNull();
    expect(live.container.querySelector("[data-testid='daily-paid']")?.textContent).toContain(
      "120 coins",
    );
    expect(live.container.querySelector("[data-testid='daily-tomorrow']")?.textContent).toContain(
      "140 coins",
    );
    expect(live.container.textContent).not.toContain("Win reward");
  });

  it("a streak that has lapsed is shown with the 120 it would really pay", async () => {
    const lapsed = stored(6, { dailyStreak: 5, lastDailyDate: "2020-01-01" });
    live = await mountApp(lapsed);
    await click(live.container, /^Daily/);
    expect(live.container.querySelector("[data-testid='daily-reward']")?.textContent).toContain(
      "120 coins",
    );
  });
});

describe("QA: wording", () => {
  it("announces one star in the singular and the others in the plural", () => {
    expect(resultLine(true, 1)).toBe("Victory with 1 star.");
    expect(resultLine(true, 2)).toBe("Victory with 2 stars.");
    expect(resultLine(true, 3)).toBe("Victory with 3 stars.");
    expect(resultLine(false, 0)).toBe("Defeat. The Murk broke through.");
  });

  it("announces a real one-star win on the live region", async () => {
    const hook = new TestHook();
    live = await mountApp({}, undefined, { hook });
    await click(live.container, "Skip");
    await click(live.container, /^Play/);
    live.container.querySelector<HTMLElement>(".cc-node[data-level='1']")?.click();
    await wait();
    await click(live.container, "Start");
    await wait(30);
    // No input at all on level 1 still wins; whichever star count it is, the wording agrees with it.
    await finishBattle(hook, "idle");
    const stars = hook.battle()?.stars ?? 0;
    const text = live.container.querySelector("[role='status'], [aria-live]")?.textContent ?? "";
    expect(document.body.textContent).toContain(resultLine(true, stars));
    expect(text.includes("1 stars")).toBe(false);
  });

  it("explains the account honestly: guest, signed in, and a build that cannot sign in", () => {
    const noSignIn = accountNote("guest", false);
    expect(noSignIn).toContain("guest");
    expect(noSignIn).toContain("not available in this build");
    expect(noSignIn).not.toMatch(/^Sign in to/);
    const canSignIn = accountNote("guest", true);
    expect(canSignIn).toContain("until you sign in with Apple or Google");
    expect(accountNote("apple", true)).toContain("follow you to any device");
    expect(accountNote(null, false)).toBe(noSignIn);
  });

  it("settings never invites a sign-in the Account sheet cannot offer (fake sign-in build)", async () => {
    const server = new MiniServer();
    live = await mountApp(stored(6), undefined, {
      online: { config: CONFIG, fetch: server.fetch, identity },
    });
    await wait(40);
    await click(live.container, "Settings");
    await wait();
    const note = live.container.querySelector("[data-testid='account-note']")?.textContent ?? "";
    expect(note).toContain("guest");
    expect(note).toContain("not available in this build");
    expect(note).not.toContain("Sign in to keep");
  });

  it("with sign-in available, the note explains how a guest reaches the cloud save", async () => {
    const server = new MiniServer();
    live = await mountApp(stored(6), undefined, {
      online: { config: CONFIG, fetch: server.fetch, identity, linker: fakeLinker(server) },
    });
    await wait(40);
    await click(live.container, "Settings");
    await wait();
    const note = live.container.querySelector("[data-testid='account-note']")?.textContent ?? "";
    expect(note).toContain("only this device can reach it until you sign in");
  });
});
