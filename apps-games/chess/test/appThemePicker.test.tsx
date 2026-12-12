import { afterEach, describe, expect, it } from "vitest";
import { APP_THEMES } from "../src/theme/appThemes";
import { click, createTestEnv, flush, type Mounted, mountApp, removeAnimate } from "./helpers/env";
import { saveOf } from "./helpers/play";

let mounted: Mounted | null = null;
afterEach(() => {
  mounted?.unmount();
  mounted = null;
  removeAnimate();
  document.body.replaceChildren();
});

const open = async (save?: Parameters<typeof createTestEnv>[0]) => {
  const test = await createTestEnv({
    route: { name: "settingsSection", params: { section: "appearance" } },
    ...save,
  });
  mounted = await mountApp(test.env);
  await flush();
  return { test, root: mounted.container };
};

const radio = (root: ParentNode, id: string): HTMLElement | null =>
  root.querySelector(`[data-app-theme="${id}"]`);

describe("the App theme picker in settings", () => {
  it("lists the four themes as a radio group below the layout", async () => {
    const { root } = await open();
    const groups = [...root.querySelectorAll('[role="radiogroup"]')];
    expect(groups.map((group) => group.getAttribute("aria-label"))).toEqual([
      "Chess layout",
      "App theme",
    ]);
    const radios = [...(groups[1]?.querySelectorAll('[role="radio"]') ?? [])];
    expect(radios.map((entry) => entry.getAttribute("aria-label"))).toEqual(
      APP_THEMES.map((theme) => theme.name),
    );
    expect(radios.map((entry) => entry.getAttribute("aria-checked"))).toEqual([
      "true",
      "false",
      "false",
      "false",
    ]);
  });

  it("applies the theme live and switches the board and pieces to its pair", async () => {
    const { test, root } = await open();
    const rootStyle = document.documentElement.style;
    expect(rootStyle.getPropertyValue("--wg-color-background")).toBe("#17153A");
    await click(radio(root, "paper"));
    expect(saveOf(test).settings).toMatchObject({
      appTheme: "paper",
      boardTheme: "paper-edition",
      pieceSet: "paper-edition",
    });
    expect(rootStyle.getPropertyValue("--wg-color-background")).toBe("#F4EFE4");
    expect(document.documentElement.dataset.appTheme).toBe("paper");
    expect(radio(root, "paper")?.getAttribute("aria-checked")).toBe("true");
    for (const theme of APP_THEMES) {
      await click(radio(root, theme.id));
      expect(saveOf(test).settings).toMatchObject({
        appTheme: theme.id,
        boardTheme: theme.board,
        pieceSet: theme.pieces,
      });
      expect(rootStyle.getPropertyValue("--wg-color-accent")).toBe(theme.tokens.colorAccent);
    }
    await click(radio(root, "paper"));
    test.env.router.reset("settingsSection", { section: "board" });
    await flush();
    expect(root.querySelector('[data-choice="paper-edition"][aria-checked="true"]')).not.toBeNull();
    expect(
      root.querySelector(
        '[data-picker="pieces"] [data-choice="paper-edition"][aria-checked="true"]',
      ),
    ).not.toBeNull();
  });

  it("lets the board and pieces be changed separately afterwards", async () => {
    const { test, root } = await open();
    await click(radio(root, "midnight"));
    test.env.router.reset("settingsSection", { section: "board" });
    await flush();
    await click(root.querySelector('[data-choice="tournament-green"]'));
    await click(root.querySelector('[data-choice="club"]'));
    expect(saveOf(test).settings).toMatchObject({
      appTheme: "midnight",
      boardTheme: "tournament-green",
      pieceSet: "club",
    });
  });

  it("keeps high contrast above the chosen theme", async () => {
    const { test, root } = await open();
    await click(radio(root, "paper"));
    test.env.router.reset("settingsSection", { section: "sound" });
    await flush();
    const toggle = [...root.querySelectorAll<HTMLElement>('[role="switch"]')].find((entry) =>
      (entry.textContent ?? "").includes("High contrast"),
    );
    await click(toggle ?? null);
    expect(document.documentElement.dataset.contrast).toBe("high");
    expect(document.documentElement.dataset.appTheme).toBe("shatranj");
    expect(document.documentElement.style.getPropertyValue("--wg-color-background")).toBe(
      "#0C0A24",
    );
    await click(toggle ?? null);
    expect(document.documentElement.dataset.appTheme).toBe("paper");
  });

  it("asks the lifecycle to recolour the native status bar", async () => {
    const { test, root } = await open();
    expect(test.lifecycle.displays.at(-1)).toMatchObject({
      statusBarColor: "#17153A",
      statusBarStyle: "light-text",
    });
    await click(radio(root, "paper"));
    expect(test.lifecycle.displays.at(-1)).toMatchObject({
      statusBarColor: "#F4EFE4",
      statusBarStyle: "dark-text",
    });
    await click(radio(root, "tournament-hall"));
    expect(test.lifecycle.displays.at(-1)).toMatchObject({
      statusBarColor: "#0F2A22",
      statusBarStyle: "light-text",
    });
  });

  it("uses code-drawn backdrops outside Shatranj and the painted art inside it", async () => {
    const { root } = await open();
    expect(root.querySelector(".ch-backdrop img")).not.toBeNull();
    await click(radio(root, "paper"));
    expect(root.querySelector(".ch-backdrop img")).toBeNull();
    expect(root.querySelector(".ch-backdrop svg[data-backdrop]")).not.toBeNull();
    await click(radio(root, "shatranj"));
    expect(root.querySelector(".ch-backdrop img")).not.toBeNull();
  });
});
