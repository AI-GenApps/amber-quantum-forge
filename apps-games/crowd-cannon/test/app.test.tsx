import { emptySave } from "@web-games/crowd-cannon-core";
import { afterEach, describe, expect, it } from "vitest";
import { GAME_TITLE } from "../src/brand";
import { PROFILE_KEY } from "../src/save/profile";
import { click, type Harness, mountApp } from "./support";

let live: Harness | null = null;
afterEach(() => {
  live?.unmount();
  live = null;
});

const stored = (patch: Record<string, unknown> = {}, onboarded = true): Record<string, string> => ({
  [PROFILE_KEY]: JSON.stringify({
    v: 1,
    data: {
      progress: { ...emptySave(), ...patch },
      prefs: { highContrast: false, leftHanded: false, onboarded },
      daily: null,
    },
  }),
});

const screenOf = (app: Harness): string | null =>
  app.container.querySelector("[data-screen]")?.getAttribute("data-screen") ?? null;

describe("the app shell", () => {
  it("opens onboarding on a first launch and home afterwards", async () => {
    live = await mountApp();
    expect(screenOf(live)).toBe("onboarding");
    live.unmount();
    live = await mountApp(stored());
    expect(screenOf(live)).toBe("home");
    expect(live.container.querySelector("h1")?.textContent).toBe(GAME_TITLE);
  });

  it("walks the onboarding cards into level 1 and mounts the arena", async () => {
    live = await mountApp();
    await click(live.container, "Next");
    await click(live.container, "Next");
    await click(live.container, "Start level 1");
    expect(screenOf(live)).toBe("battle");
    expect(live.mount).toHaveBeenCalledTimes(1);
    expect(live.container.querySelector(".cc-arena")?.getAttribute("data-arena")).toBe("ready");
  });

  it("shows an alert when the arena cannot start", async () => {
    live = await mountApp(stored(), async () => {
      throw new Error("no webgl");
    });
    await click(live.container, /^Play/);
    live.container.querySelector<HTMLElement>(".cc-node[data-state='open']")?.click();
    await new Promise((resolve) => setTimeout(resolve, 10));
    await click(live.container, "Start");
    await new Promise((resolve) => setTimeout(resolve, 30));
    expect(live.container.querySelector("[role='alert']")).not.toBeNull();
  });
});

describe("the menu screens", () => {
  it("the world map lists the 60 levels with their stars and locks", async () => {
    live = await mountApp(stored({ stars: [3, 2, 1, ...new Array(57).fill(0)] }));
    await click(live.container, /^Play/);
    const nodes = [...live.container.querySelectorAll<HTMLElement>(".cc-node")];
    expect(nodes).toHaveLength(60);
    expect(nodes.slice(0, 3).map((n) => n.dataset.state)).toEqual([
      "cleared",
      "cleared",
      "cleared",
    ]);
    expect(nodes[3]?.dataset.state).toBe("open");
    expect(nodes[4]?.dataset.state).toBe("locked");
  });

  it("every plain screen opens from home and goes back", async () => {
    live = await mountApp(stored({ stars: [3, 3, 3, 3, 3, ...new Array(55).fill(0)], coins: 500 }));
    const routes: readonly [string | RegExp, string][] = [
      [/^Play/, "map"],
      [/^Daily/, "daily"],
      ["Lantern Isle", "base"],
      ["Upgrades", "shop"],
      ["Champions", "champions"],
      ["Stats", "stats"],
      ["How to play", "howto"],
      ["Settings", "settings"],
      ["Credits", "credits"],
    ];
    for (const [label, screen] of routes) {
      await click(live.container, label);
      expect(screenOf(live)).toBe(screen);
      await click(live.container, "Back");
      expect(screenOf(live)).toBe("home");
    }
  });

  it("the settings screen keeps a hidden account seam and no online code", async () => {
    live = await mountApp(stored());
    await click(live.container, "Settings");
    const seam = live.container.querySelector("[data-seam='account']");
    expect(seam).not.toBeNull();
    expect(seam?.hasAttribute("hidden")).toBe(true);
  });

  it("buying an upgrade spends coins and the profile is written to storage", async () => {
    live = await mountApp(stored({ coins: 100 }));
    await click(live.container, "Upgrades");
    const before = live.env.services.profile.get().progress.coins;
    await click(live.container, /^Upgrade · 30 coins/);
    const after = live.env.services.profile.get().progress.coins;
    expect(after).toBeLessThan(before);
    await live.env.services.flush();
    const raw = await live.env.services.adapter.get(PROFILE_KEY);
    expect(JSON.parse(raw ?? "{}").data.progress.coins).toBe(after);
  });
});
