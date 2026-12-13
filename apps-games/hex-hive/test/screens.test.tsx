import { kitCss } from "@web-games/kit";
import { act } from "preact/test-utils";
import { afterEach, describe, expect, it } from "vitest";
import { ACCOUNT_ENTRY_ENABLED } from "../src/features";
import { gameCss } from "../src/theme/styles";
import {
  byText,
  click,
  makeEnv,
  mount,
  press,
  settle,
  skipOnboarding,
  unmount,
} from "./helpers/env";
import { playOut } from "./helpers/play";

let current: ReturnType<typeof makeEnv> | null = null;
afterEach(() => {
  if (current) unmount(current);
  current = null;
});

const home = async (options: Parameters<typeof makeEnv>[0] = {}) => {
  const test = makeEnv(options);
  skipOnboarding(test.adapter);
  current = test;
  await mount(test);
  return test;
};

describe("home", () => {
  it("lists every way in and no Continue before a game exists", async () => {
    const test = await home();
    for (const label of ["New game", "Daily hive", "How to play", "Stats", "Settings", "Credits"]) {
      expect(byText(test.host, label), label).not.toBeNull();
    }
    expect(byText(test.host, "Continue")).toBeNull();
    expect(test.host.querySelectorAll("h1")).toHaveLength(1);
  });

  it("reflects today's daily status on the Daily hive button", async () => {
    const test = await home();
    expect(byText(test.host, "Daily hive")?.textContent).toContain("Today's board is ready");
    test.env.session.startDaily();
    await settle();
    expect(test.host.textContent).toContain("In progress: continue today's board");
  });
});

describe("daily screen", () => {
  it("plays today's board once and then shows the result", async () => {
    const test = await home();
    await click(byText(test.host, "Daily hive"));
    expect(test.host.querySelector("[data-screen='daily']")).not.toBeNull();
    expect(test.host.textContent).toContain("Board for 2026-12-13 (UTC)");
    expect(test.host.textContent).toContain("Next board in 12 h 0 min");
    await click(byText(test.host, "Play today's board"));
    expect(test.host.querySelector("[data-screen='game']")?.textContent).toContain(
      "Daily hive 2026-12-13",
    );
    await act(async () => {
      playOut(test.env.session);
    });
    await settle();
    await click(byText(test.host, "Home"));
    await click(byText(test.host, "Daily hive"));
    expect(byText(test.host, "Play today's board")).toBeNull();
    expect(test.host.textContent).toContain("Today's result");
    expect(test.host.textContent).toContain("1 days");
    const score = test.env.profile.get().save.daily?.score ?? -1;
    expect(test.host.querySelector(".hh-bignum")?.textContent).toBe(score.toLocaleString("en-US"));
  });

  it("explains a used attempt", async () => {
    const test = await home();
    test.env.session.startDaily();
    test.env.profile.setResume(null, 3);
    await click(byText(test.host, "Daily hive"));
    expect(test.host.textContent).toContain("Today's attempt is used");
    expect(byText(test.host, "Play today's board")).toBeNull();
  });
});

describe("stats", () => {
  it("shows the totals after a finished game", async () => {
    const test = await home({ seeds: [21] });
    test.env.session.startClassic();
    playOut(test.env.session);
    const { save, meta } = test.env.profile.get();
    await click(byText(test.host, "Stats"));
    const text = test.host.querySelector("[data-testid='stats']")?.textContent ?? "";
    expect(text).toContain(`Games played1`);
    expect(text).toContain(save.bestScore.toLocaleString("en-US"));
    expect(text).toContain(meta.totalMoves.toLocaleString("en-US"));
  });
});

describe("settings", () => {
  it("flips each switch, persists it and updates the document", async () => {
    const test = await home();
    await click(byText(test.host, "Settings"));
    const toggle = (label: string) =>
      byText(test.host, label, "button[role='switch']") as HTMLElement;
    expect(test.host.querySelectorAll("button[role='switch']")).toHaveLength(6);
    expect(toggle("High contrast").getAttribute("aria-checked")).toBe("false");
    await click(toggle("High contrast"));
    expect(toggle("High contrast").getAttribute("aria-checked")).toBe("true");
    expect(document.documentElement.dataset.contrast).toBe("high");
    await click(toggle("Colour-blind friendly tiles"));
    expect(document.documentElement.dataset.palette).toBe("safe");
    await click(toggle("Sound effects"));
    await click(toggle("Reduce motion"));
    const raw = JSON.parse((await test.adapter.get("hex-hive.settings")) ?? "{}") as {
      data: Record<string, boolean>;
    };
    expect(raw.data).toMatchObject({
      highContrast: true,
      colorBlind: true,
      sound: false,
      reducedMotion: true,
    });
  });

  it("keeps the Account entry hidden for now", async () => {
    expect(ACCOUNT_ENTRY_ENABLED).toBe(false);
    const test = await home();
    await click(byText(test.host, "Settings"));
    expect(byText(test.host, "Account")).toBeNull();
  });

  it("resets progress only after a confirmation", async () => {
    const test = await home({ seeds: [5] });
    test.env.session.startClassic();
    playOut(test.env.session);
    expect(test.env.profile.get().save.gamesPlayed).toBe(1);
    await click(byText(test.host, "Settings"));
    await click(byText(test.host, "Reset progress"));
    await click(byText(test.host, "Cancel"));
    expect(test.env.profile.get().save.gamesPlayed).toBe(1);
    await click(byText(test.host, "Reset progress"));
    await click(byText(test.host, "Reset", "[role='dialog'] button"));
    await test.env.profile.flush();
    expect(test.env.profile.get().save.gamesPlayed).toBe(0);
    expect(test.env.profile.get().meta.onboarded).toBe(true);
  });

  it("goes back with the back button", async () => {
    const test = await home();
    await click(byText(test.host, "Settings"));
    await click(test.host.querySelector("button[aria-label='Back']"));
    expect(test.host.querySelector("[data-screen='home']")).not.toBeNull();
  });
});

describe("how to play and credits", () => {
  it("explains the six directions, merging, undo and lists all fourteen tiers", async () => {
    const test = await home();
    await click(byText(test.host, "How to play"));
    expect(test.host.querySelector("[data-screen='howto']")).not.toBeNull();
    expect(test.host.querySelector("svg[aria-label^='Six slide directions']")).not.toBeNull();
    expect(test.host.querySelectorAll(".hh-ladder li")).toHaveLength(14);
    expect(test.host.textContent).toContain("Queen");
    expect(test.host.textContent).toContain("3 moves per game");
  });

  it("shows the credits", async () => {
    const test = await home();
    await click(byText(test.host, "Credits"));
    expect(test.host.querySelector("[data-screen='credits']")?.textContent).toContain(
      "Sound: synthesised",
    );
  });
});

describe("accessibility of every screen", () => {
  it("gives each screen one h1, named buttons and only 48px kit controls", async () => {
    const test = await home({ seeds: [2] });
    const visit = async (open: () => Promise<void>) => {
      await open();
      expect(test.host.querySelectorAll("h1").length).toBe(1);
      for (const button of test.host.querySelectorAll("button")) {
        const named = (button.getAttribute("aria-label") ?? button.textContent ?? "").trim();
        expect(named.length, button.outerHTML).toBeGreaterThan(0);
        expect(button.className, button.outerHTML).toMatch(/wg-(btn|toggle|tab)/);
      }
    };
    await visit(async () => undefined);
    for (const label of ["Daily hive", "How to play", "Stats", "Settings", "Credits"]) {
      await visit(async () => {
        await click(byText(test.host, label));
      });
      await click(test.host.querySelector("button[aria-label='Back']"));
    }
    await visit(async () => {
      await click(byText(test.host, "New game"));
    });
    await press("x");
  });

  it("sizes controls and keeps the page from scrolling sideways in the stylesheets", () => {
    expect(kitCss).toMatch(/\.wg-btn \{[^}]*min-height: 48px; min-width: 48px/);
    expect(kitCss).toMatch(/\.wg-toggle \{[^}]*min-height: 48px/);
    expect(gameCss).toMatch(/\.hh-dir \{[^}]*min-height: 48px/);
    expect(gameCss).toMatch(/html, body \{[^}]*overflow: hidden/);
    expect(gameCss).toMatch(/#app \{[^}]*overflow-x: hidden/);
    expect(gameCss).toMatch(/\.hh-screen \{[^}]*overflow-x: hidden/);
    expect(gameCss).toContain("max-width: 560px");
  });

  it("honours reduced motion: the document says so and the game draws no bursts", async () => {
    const test = await home();
    expect(document.documentElement.dataset.motion).toBe("reduced");
    expect(gameCss).toContain('[data-motion="reduced"]');
    expect(gameCss).toContain("prefers-reduced-motion: reduce");
    expect(test.env.motion.reduced).toBe(true);
    await click(byText(test.host, "New game"));
    expect(test.host.querySelector(".hh-burst")).toBeNull();
  });
});
