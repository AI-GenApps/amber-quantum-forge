import { afterEach, describe, expect, it } from "vitest";
import {
  byText,
  click,
  createTestEnv,
  KEY_OF,
  type Mounted,
  mountApp,
  press,
  resetDom,
  type TestEnv,
} from "./helpers/env";
import { SEED, untilOver } from "./helpers/play";

let mounted: Mounted | null = null;

afterEach(() => {
  mounted?.unmount();
  mounted = null;
  resetDom();
});

const open = async (test: TestEnv = createTestEnv()) => {
  mounted = await mountApp(test.env);
  const root = mounted.container;
  const skip = [...root.querySelectorAll("button")].find((b) => b.textContent === "Skip");
  if (skip) await click(skip);
  return { root, test };
};

const attr = (root: HTMLElement, name: string): string | null =>
  root.querySelector(".ef-app")?.getAttribute(name) ?? null;

describe("home", () => {
  it("lists every destination", async () => {
    const { root } = await open();
    expect(root.querySelector("h1")?.textContent).toBe("Element Forge");
    for (const label of [
      "New game",
      "Daily forge",
      "Collection book",
      "Statistics",
      "How to play",
      "Settings",
      "Credits",
    ]) {
      expect(byText(root, "button", label)).toBeTruthy();
    }
    expect(root.textContent).toContain("0 of 12 found");
    expect(root.textContent).not.toContain("Continue game");
  });
});

describe("statistics and the collection book", () => {
  it("start empty and fill as games are played", async () => {
    const { root } = await open();
    await click(byText(root, "button", "Statistics"));
    expect(root.querySelector("h1")?.textContent).toBe("Statistics");
    expect(root.querySelector("dl")?.textContent).toContain("Games played0");
    await click(root.querySelector('[aria-label="Back"]'));
    await click(byText(root, "button", "Collection book"));
    expect(root.querySelector('[data-book-progress="true"]')?.textContent).toBe("0 of 12 found");
    expect(root.querySelectorAll('.ef-card-entry[data-found="true"]')).toHaveLength(0);
    expect(root.querySelectorAll(".ef-card-entry")).toHaveLength(13);
    await click(root.querySelector('[aria-label="Back"]'));
    await click(byText(root, "button", "New game"));
    for (const move of untilOver(SEED).slice(0, 12)) await press(KEY_OF[move] as string);
    await click(root.querySelector('[aria-label="Back"]'));
    await click(byText(root, "button", "Collection book"));
    const found = root.querySelectorAll('.ef-card-entry[data-found="true"]').length;
    expect(found).toBeGreaterThanOrEqual(2);
    expect(root.textContent).toContain("Pebble");
    expect(root.textContent).toContain("A river-worn stone");
    expect(root.textContent).toContain("???");
    await click(root.querySelector('[aria-label="Back"]'));
    await click(byText(root, "button", "Statistics"));
    expect(root.querySelector("dl")?.textContent).toContain("Total moves12");
    expect(root.querySelector("dl")?.textContent).toContain(`Elements found${found} / 12`);
  });
});

describe("settings", () => {
  it("toggles sound, vibration, reduced motion, high contrast and colour-blind tiles", async () => {
    const test = createTestEnv();
    const { root } = await open(test);
    await click(byText(root, "button", "Settings"));
    expect(root.querySelectorAll('[role="switch"]')).toHaveLength(5);
    expect(attr(root, "data-reduced")).toBe("false");
    await click(byText(root, '[role="switch"]', "Reduce motion"));
    expect(attr(root, "data-reduced")).toBe("true");
    await click(byText(root, '[role="switch"]', "High contrast"));
    expect(attr(root, "data-contrast")).toBe("true");
    expect(document.documentElement.style.getPropertyValue("--wg-color-background")).toBe(
      "#000000",
    );
    await click(byText(root, '[role="switch"]', "Colour-blind friendly tiles"));
    expect(attr(root, "data-colorblind")).toBe("true");
    await click(byText(root, '[role="switch"]', "Sound effects"));
    await click(byText(root, '[role="switch"]', "Vibration"));
    expect(test.env.settings.get()).toEqual({
      sound: false,
      haptics: false,
      reducedMotion: true,
      highContrast: true,
      colorBlind: true,
    });
  });

  it("keeps the choices after a reload and shows tile names in colour-blind mode", async () => {
    const first = createTestEnv();
    let { root } = await open(first);
    await click(byText(root, "button", "Settings"));
    await click(byText(root, '[role="switch"]', "Colour-blind friendly tiles"));
    await click(byText(root, '[role="switch"]', "High contrast"));
    mounted?.unmount();
    resetDom();
    const second = createTestEnv({ adapter: first.adapter });
    ({ root } = await open(second));
    expect(attr(root, "data-colorblind")).toBe("true");
    expect(attr(root, "data-contrast")).toBe("true");
    await click(byText(root, "button", "New game"));
    expect(root.querySelector(".ef-board")?.getAttribute("data-board")).toBe("true");
    const names = [...root.querySelectorAll(".ef-tile__name")].map((node) => node.textContent);
    expect(names.length).toBeGreaterThanOrEqual(2);
    expect(names.every((name) => name === "Pebble" || name === "Sand")).toBe(true);
  });

  it("follows the system setting for reduced motion", async () => {
    const test = createTestEnv({ systemReducedMotion: () => true });
    const { root } = await open(test);
    expect(test.env.settings.effectiveReducedMotion()).toBe(true);
    expect(root.querySelector(".ef-app")).not.toBeNull();
  });

  it("hides the account entry until the online milestone provides one", async () => {
    const { root } = await open();
    await click(byText(root, "button", "Settings"));
    expect(root.textContent).not.toContain("Account");
    mounted?.unmount();
    resetDom();
    const withAccount = createTestEnv();
    const env = { ...withAccount.env, AccountEntry: () => <p data-account="true">Sign in</p> };
    mounted = await mountApp(env);
    const skip = [...mounted.container.querySelectorAll("button")].find(
      (b) => b.textContent === "Skip",
    );
    if (skip) await click(skip);
    await click(byText(mounted.container, "button", "Settings"));
    expect(mounted.container.querySelector('[data-account="true"]')).not.toBeNull();
  });
});

describe("guide and credits", () => {
  it("explains the rules, the chain and the catalyst", async () => {
    const { root } = await open();
    await click(byText(root, "button", "How to play"));
    expect(root.querySelector("h1")?.textContent).toBe("How to play");
    expect(root.textContent).toContain("every 25th move");
    expect(root.querySelectorAll(".ef-chain li")).toHaveLength(12);
    expect(root.textContent).toContain("Forge Heart");
  });

  it("lists the credits and says there are no ads", async () => {
    const { root } = await open();
    await click(byText(root, "button", "Credits"));
    expect(root.querySelector("h1")?.textContent).toBe("Credits");
    expect(root.textContent).toContain("No ads, no tracking");
  });
});
