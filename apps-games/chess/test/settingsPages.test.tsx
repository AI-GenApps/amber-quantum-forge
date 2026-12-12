import { act } from "preact/test-utils";
import { afterEach, describe, expect, it } from "vitest";
import { SETTINGS_SECTIONS } from "../src/app/routes";
import { KIND_KEY } from "../src/online/account";
import {
  byText,
  click,
  createTestEnv,
  flush,
  type Mounted,
  mountApp,
  removeAnimate,
  type TestEnv,
} from "./helpers/env";
import { saveOf } from "./helpers/play";
import { createWorld } from "./online/world";

let mounted: Mounted | null = null;
afterEach(() => {
  mounted?.unmount();
  mounted = null;
  removeAnimate();
  document.body.replaceChildren();
});

const open = async (settings: Record<string, unknown> = {}, storedKind?: string) => {
  const test = await createTestEnv({
    route: { name: "settings" },
    save: (base) => ({
      ...base,
      onboardingDone: true,
      settings: { ...base.settings, appDesign: "studio", ...settings },
    }),
  });
  if (storedKind !== undefined) await test.adapter.set(KIND_KEY, storedKind);
  mounted = await mountApp(test.env);
  await flush();
  return { test, root: mounted.container };
};

const openOnline = async (storedKind: string) => {
  const test = await createTestEnv({
    route: { name: "settings" },
    save: (base) => ({ ...base, onboardingDone: true }),
  });
  await test.adapter.set(KIND_KEY, storedKind);
  const world = createWorld(test.adapter, () => test.time.now);
  mounted = await mountApp({ ...test.env, online: world.online });
  await flush(8);
  return { test, root: mounted.container, world };
};

const rowIds = (root: ParentNode): (string | null)[] =>
  Array.from(root.querySelectorAll("[data-settings-row]"), (row) =>
    row.getAttribute("data-settings-row"),
  );

const summary = (root: ParentNode, id: string): string =>
  root.querySelector(`[data-settings-row="${id}"] .ch-settings-row-summary`)?.textContent ?? "";

const screen = (root: ParentNode): string | null =>
  root.querySelector("[data-screen]")?.getAttribute("data-screen") ?? null;

const back = async (test: TestEnv): Promise<void> => {
  await act(() => test.lifecycle.pressBack());
  await flush();
};

describe("the Settings list", () => {
  it("is a short list of rows with a one-line summary each, and a reset at the foot", async () => {
    const { root } = await open();
    expect(rowIds(root)).toEqual(["appearance", "board", "sound", "help"]);
    expect(root.querySelectorAll('[role="switch"], [role="radio"]')).toHaveLength(0);
    expect(summary(root, "appearance")).toBe("Studio · Shatranj Royale");
    expect(summary(root, "board")).toBe("Shatranj board · Royale pieces");
    expect(summary(root, "sound")).toBe("Sound on · Haptics on");
    expect(summary(root, "help")).toBe("Welcome tour, credits and privacy");
    expect(byText(root, "button", "Reset all progress")).not.toBeNull();
    const titles = Array.from(
      root.querySelectorAll(".ch-settings-row-title"),
      (el) => el.textContent,
    );
    expect(titles).toEqual([
      "Appearance",
      "Board & pieces",
      "Sound & accessibility",
      "Help & about",
    ]);
  });

  it("keeps the summaries in step with the settings", async () => {
    const { root } = await open({
      appDesign: "classic",
      appTheme: "paper",
      boardTheme: "tournament-green",
      pieceSet: "club",
      sound: false,
      haptics: false,
      reducedMotion: true,
      highContrast: true,
    });
    expect(summary(root, "appearance")).toBe("Classic · Paper Edition");
    expect(summary(root, "board")).toBe("Tournament Green board · Club pieces");
    expect(summary(root, "sound")).toBe("Sound off · Haptics off · Reduce motion · High contrast");
  });

  it("opens every page from its row, titles it, and goes back to the list", async () => {
    const { test, root } = await open();
    const titles: Record<string, string> = {
      appearance: "Appearance",
      board: "Board & pieces",
      sound: "Sound & accessibility",
      help: "Help & about",
    };
    for (const [id, title] of Object.entries(titles)) {
      await click(root.querySelector(`[data-settings-row="${id}"]`));
      expect(screen(root)).toBe("settingsSection");
      expect(root.querySelector(`[data-settings-section="${id}"]`)).not.toBeNull();
      expect(root.querySelector(".ch-title")?.textContent).toBe(title);
      expect(
        root.querySelector('.ch-app-nav [data-route="settings"]')?.getAttribute("aria-current"),
      ).toBe("page");
      if (id === "appearance") await click(root.querySelector('button[aria-label="Back"]'));
      else await back(test);
      expect(screen(root)).toBe("settings");
    }
  });

  it("lists every section on its own route", () => {
    expect([...SETTINGS_SECTIONS]).toEqual(["appearance", "board", "sound", "profile", "help"]);
  });

  it("opens About from the Help page and returns to it", async () => {
    const { test, root } = await open();
    await click(root.querySelector('[data-settings-row="help"]'));
    await click(byText(root, "button", "About"));
    expect(screen(root)).toBe("about");
    expect(
      root.querySelector('.ch-app-nav [data-route="settings"]')?.getAttribute("aria-current"),
    ).toBe("page");
    await back(test);
    expect(root.querySelector('[data-settings-section="help"]')).not.toBeNull();
  });

  it("returns to the list from a page when the Settings tab is pressed", async () => {
    const { root } = await open();
    await click(root.querySelector('[data-settings-row="sound"]'));
    await click(root.querySelector('.ch-app-nav [data-route="settings"]'));
    expect(screen(root)).toBe("settings");
  });

  it("changes a setting on its page and shows it in the list afterwards", async () => {
    const { test, root } = await open();
    await click(root.querySelector('[data-settings-row="sound"]'));
    const sound = Array.from(root.querySelectorAll<HTMLElement>('[role="switch"]')).find((el) =>
      (el.textContent ?? "").includes("Sound effects"),
    );
    await click(sound ?? null);
    expect(saveOf(test).settings.sound).toBe(false);
    await back(test);
    expect(summary(root, "sound")).toBe("Sound off · Haptics on");
  });
});

describe("the reset action", () => {
  it("still needs two confirmations before it erases anything", async () => {
    const { test, root } = await open();
    await click(byText(root, "button", "Reset all progress"));
    await click(byText(document, ".wg-sheet button", "Cancel"));
    expect(saveOf(test).onboardingDone).toBe(true);
    await click(byText(root, "button", "Reset all progress"));
    await click(byText(document, ".wg-sheet button", "Continue"));
    expect(saveOf(test).onboardingDone).toBe(true);
    await click(byText(document, ".wg-sheet button", "Erase everything"));
    await flush(8);
    expect(saveOf(test).onboardingDone).toBe(false);
    expect(screen(root)).toBe("designPicker");
  });
});

describe("the online profile row", () => {
  it("is hidden when online play is not configured", async () => {
    const { root } = await open({}, "apple");
    expect(root.querySelector('[data-settings-row="profile"]')).toBeNull();
  });

  it("says Guest, Saved with Apple or Saved with Google from the stored kind, with no request", async () => {
    for (const [kind, text] of [
      ["guest", "Guest"],
      ["apple", "Saved with Apple"],
      ["google", "Saved with Google"],
    ] as const) {
      const { root, world } = await openOnline(kind);
      expect(rowIds(root)).toEqual(["appearance", "board", "sound", "profile", "help"]);
      expect(summary(root, "profile")).toBe(text);
      expect(world.requests).toEqual([]);
      mounted?.unmount();
      document.body.replaceChildren();
    }
  });

  it("opens the profile page with the account panel", async () => {
    const { root, world } = await openOnline("apple");
    await click(root.querySelector('[data-settings-row="profile"]'));
    expect(
      root.querySelector('[data-settings-section="profile"] [data-account-panel="settings"]'),
    ).not.toBeNull();
    expect(root.querySelector(".ch-title")?.textContent).toBe("Online profile");
    expect(world.requests).toEqual([]);
  });
});
