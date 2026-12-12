import { afterEach, describe, expect, it, vi } from "vitest";
import type { AppIconApi, AppIconId } from "../src/native/appIcon";
import { APP_ICON_IDS } from "../src/native/appIcon";
import type { defaultSave } from "../src/save/defaults";
import {
  byText,
  click,
  createTestEnv,
  flush,
  type Mounted,
  mountApp,
  removeAnimate,
} from "./helpers/env";
import { saveOf } from "./helpers/play";

let mounted: Mounted | null = null;
afterEach(() => {
  mounted?.unmount();
  mounted = null;
  removeAnimate();
  document.body.replaceChildren();
});

const fakeIcons = (
  options: {
    readonly available?: boolean;
    readonly current?: AppIconId;
    readonly set?: (icon: AppIconId) => Promise<{ supported: boolean; icon: AppIconId }>;
  } = {},
) => {
  let current = options.current ?? "studio";
  const api: AppIconApi = {
    isAvailable: () => options.available ?? true,
    getIcon: vi.fn(async () => ({ supported: true, icon: current })),
    setIcon: vi.fn(async ({ icon }) => {
      const result = options.set ? await options.set(icon) : { supported: true, icon };
      if (result.supported) current = result.icon;
      return result;
    }),
  };
  return api;
};

const open = async (
  appIcons: AppIconApi,
  save?: (base: ReturnType<typeof defaultSave>) => ReturnType<typeof defaultSave>,
) => {
  const test = await createTestEnv({
    appIcons,
    route: { name: "settingsSection", params: { section: "appearance" } },
    save,
  });
  mounted = await mountApp(test.env);
  await flush();
  return { test, root: mounted.container };
};

describe("iOS app icon settings", () => {
  it("shows accessible previews only when the iOS adapter is available", async () => {
    const webIcons = fakeIcons({ available: false });
    const { root } = await open(webIcons);
    expect(root.querySelector('[data-picker="app-icon"]')).toBeNull();
    expect(webIcons.getIcon).not.toHaveBeenCalled();
    expect(webIcons.setIcon).not.toHaveBeenCalled();
  });

  it("reads the native icon and renders labeled choices with the requested previews", async () => {
    const icons = fakeIcons({ current: "royal" });
    const { root } = await open(icons);
    const picker = root.querySelector('[data-picker="app-icon"]');
    expect(icons.getIcon).toHaveBeenCalledTimes(1);
    expect(
      [...root.querySelectorAll<HTMLElement>("[data-app-icon]")].map((item) =>
        item.getAttribute("data-app-icon"),
      ),
    ).toEqual([...APP_ICON_IDS]);
    expect(root.querySelector<HTMLInputElement>('[data-app-icon="royal"] input')?.checked).toBe(
      true,
    );
    for (const icon of APP_ICON_IDS) {
      const choice = root.querySelector(`[data-app-icon="${icon}"]`);
      expect(choice?.querySelector("input")?.getAttribute("type")).toBe("radio");
      expect(choice?.querySelector("img")?.getAttribute("src")).toBe(`/app-icons/${icon}.png`);
      expect(choice?.querySelector("img")?.getAttribute("alt")).toBe("");
    }
    expect(picker?.tagName).toBe("FIELDSET");
  });

  it("uses a manual icon choice and turns theme matching off after success", async () => {
    const icons = fakeIcons({ current: "royal" });
    const { test, root } = await open(icons, (base) => ({
      ...base,
      settings: { ...base.settings, matchAppTheme: true },
    }));
    await click(root.querySelector('[data-app-icon="paper"]'));
    expect(icons.setIcon).toHaveBeenCalledWith({ icon: "paper" });
    expect(root.querySelector<HTMLInputElement>('[data-app-icon="paper"] input')?.checked).toBe(
      true,
    );
    expect(saveOf(test).settings.matchAppTheme).toBe(false);
  });

  it("turns matching off without a native call when the selected icon is already active", async () => {
    const icons = fakeIcons({ current: "studio" });
    const { test, root } = await open(icons, (base) => ({
      ...base,
      settings: { ...base.settings, matchAppTheme: true },
    }));
    await click(root.querySelector('[data-app-icon="studio"]'));
    expect(icons.setIcon).not.toHaveBeenCalled();
    expect(saveOf(test).settings.matchAppTheme).toBe(false);
  });

  it("enables theme matching with the current theme and follows explicit theme taps only", async () => {
    const icons = fakeIcons({ current: "original" });
    const { test, root } = await open(icons, (base) => ({
      ...base,
      settings: { ...base.settings, appTheme: "midnight" },
    }));
    expect(icons.setIcon).not.toHaveBeenCalled();
    expect(saveOf(test).settings.matchAppTheme).toBe(false);
    const match = [...root.querySelectorAll<HTMLElement>('[role="switch"]')].find((entry) =>
      (entry.textContent ?? "").includes("Match app theme"),
    );
    await click(match ?? null);
    expect(icons.setIcon).toHaveBeenNthCalledWith(1, { icon: "studio" });
    expect(saveOf(test).settings.matchAppTheme).toBe(true);

    await click(root.querySelector('[data-app-theme="paper"]'));
    expect(icons.setIcon).toHaveBeenNthCalledWith(2, { icon: "paper" });
    expect(saveOf(test).settings.appTheme).toBe("paper");
    expect(saveOf(test).settings.matchAppTheme).toBe(true);
    test.env.router.reset("settingsSection", { section: "board" });
    await flush();
    await click(root.querySelector('[data-choice="tournament-green"]'));
    expect(icons.setIcon).toHaveBeenCalledTimes(2);
  });

  it("does not set the native icon on Settings open, board changes, or reset", async () => {
    const icons = fakeIcons({ current: "royal" });
    const { test, root } = await open(icons, (base) => ({
      ...base,
      settings: { ...base.settings, matchAppTheme: true },
    }));
    expect(icons.getIcon).toHaveBeenCalledTimes(1);
    expect(icons.setIcon).not.toHaveBeenCalled();
    test.env.router.reset("settingsSection", { section: "board" });
    await flush();
    await click(root.querySelector('[data-choice="tournament-green"]'));
    expect(icons.setIcon).not.toHaveBeenCalled();
    test.env.router.reset("settings");
    await flush();
    await click(byText(root, "button", "Reset all progress"));
    await click(byText(document, ".wg-btn", "Continue"));
    await click(byText(document, ".wg-btn", "Erase everything"));
    expect(saveOf(test).settings.matchAppTheme).toBe(false);
    expect(icons.setIcon).not.toHaveBeenCalled();
  });

  it("shows a change error and preserves the last successful icon and preference", async () => {
    const icons = fakeIcons({
      current: "royal",
      set: async () => {
        throw new Error("native failure");
      },
    });
    const { test, root } = await open(icons, (base) => ({
      ...base,
      settings: { ...base.settings, matchAppTheme: true },
    }));
    await click(root.querySelector('[data-app-icon="paper"]'));
    expect(root.querySelector('[role="alert"]')?.textContent).toContain(
      "Could not change the app icon",
    );
    expect(root.querySelector<HTMLInputElement>('[data-app-icon="royal"] input')?.checked).toBe(
      true,
    );
    expect(saveOf(test).settings.matchAppTheme).toBe(true);
  });

  it("keeps matching disabled when enabling it fails", async () => {
    const icons = fakeIcons({
      set: async () => {
        throw new Error("native failure");
      },
    });
    const { test, root } = await open(icons);
    const match = [...root.querySelectorAll<HTMLElement>('[role="switch"]')].find((entry) =>
      (entry.textContent ?? "").includes("Match app theme"),
    );
    await click(match ?? null);
    expect(saveOf(test).settings.matchAppTheme).toBe(false);
    expect(root.querySelector('[role="alert"]')?.textContent).toContain(
      "Could not change the app icon",
    );
  });

  it("does not enable matching when native reports a different active icon", async () => {
    const icons = fakeIcons({
      set: async () => ({ supported: true, icon: "original" }),
    });
    const { test, root } = await open(icons, (base) => ({
      ...base,
      settings: { ...base.settings, appTheme: "paper" },
    }));
    const match = [...root.querySelectorAll<HTMLElement>('[role="switch"]')].find((entry) =>
      (entry.textContent ?? "").includes("Match app theme"),
    );
    await click(match ?? null);
    expect(saveOf(test).settings.matchAppTheme).toBe(false);
    expect(root.querySelector<HTMLInputElement>('[data-app-icon="original"] input')?.checked).toBe(
      true,
    );
    expect(root.querySelector('[role="alert"]')?.textContent).toContain(
      "did not change to the requested design",
    );
  });

  it("turns matching off if a theme change cannot reach its mapped icon", async () => {
    const icons = fakeIcons({
      current: "royal",
      set: async () => {
        throw new Error("native failure");
      },
    });
    const { test, root } = await open(icons, (base) => ({
      ...base,
      settings: { ...base.settings, matchAppTheme: true },
    }));
    await click(root.querySelector('[data-app-theme="paper"]'));
    expect(saveOf(test).settings.matchAppTheme).toBe(false);
    expect(root.querySelector('[role="alert"]')?.textContent).toContain(
      "Could not change the app icon",
    );
  });

  it("drops queued native updates when Settings unmounts", async () => {
    const icons = fakeIcons({ current: "studio" });
    const test = await createTestEnv({
      appIcons: icons,
      route: { name: "settingsSection", params: { section: "appearance" } },
      save: (base) => ({ ...base, settings: { ...base.settings, matchAppTheme: true } }),
    });
    mounted = await mountApp(test.env);
    await flush();
    const theme = mounted.container.querySelector('[data-app-theme="paper"]');
    theme?.dispatchEvent(new MouseEvent("click", { bubbles: true, cancelable: true }));
    theme?.dispatchEvent(new MouseEvent("click", { bubbles: true, cancelable: true }));
    mounted.unmount();
    await flush();
    mounted = null;
    expect(icons.setIcon).not.toHaveBeenCalled();
  });
});
