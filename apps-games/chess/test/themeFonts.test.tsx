import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { createBoot } from "../src/app/boot";
import { createServices } from "../src/services";
import { APP_THEMES, appThemeOf } from "../src/theme/appThemes";
import { loadFaces } from "../src/theme/fontLoader";
import { facesFor, familyOf } from "../src/theme/fonts";
import { applyGameTheme, gameTokensFor, highContrastTheme, themeFor } from "../src/theme/tokens";
import { click, createTestEnv, flush, type Mounted, mountApp, removeAnimate } from "./helpers/env";

const families = (theme: string): string[] => [
  ...new Set(facesFor(appThemeOf(theme).fonts).map((face) => face.family)),
];

const fontDoc = (fonts: { load(font: string): Promise<unknown> }) => ({
  head: document.head,
  createElement: (tag: "style") => document.createElement(tag),
  getElementById: (id: string) => document.getElementById(id),
  fonts,
});

const injected = (): string[] =>
  [...document.head.querySelectorAll('style[id^="ch-font-"]')].map((style) => style.id);

describe("per-theme font tokens", () => {
  it("gives each theme the faces of its mockup", () => {
    const stacks = APP_THEMES.map((theme) => [theme.id, theme.fonts] as const);
    expect(stacks).toEqual([
      [
        "shatranj",
        {
          display: '"Cinzel", serif',
          body: '"Inter", sans-serif',
          mono: '"JetBrains Mono", monospace',
        },
      ],
      [
        "tournament-hall",
        {
          display: '"Fraunces", serif',
          body: '"Inter", sans-serif',
          mono: '"JetBrains Mono", monospace',
        },
      ],
      [
        "midnight",
        {
          display: '"Space Grotesk", sans-serif',
          body: '"Space Grotesk", sans-serif',
          mono: '"JetBrains Mono", monospace',
        },
      ],
      [
        "paper",
        {
          display: '"Newsreader", serif',
          body: '"Inter", sans-serif',
          mono: '"IBM Plex Mono", monospace',
        },
      ],
    ]);
  });

  it("flows the fonts through the kit tokens and the mono variable", () => {
    for (const theme of APP_THEMES) {
      expect(theme.tokens.fontDisplay).toBe(theme.fonts.display);
      expect(theme.tokens.fontBody).toBe(theme.fonts.body);
      expect(themeFor(theme.id, false).fontDisplay).toBe(theme.fonts.display);
      expect(gameTokensFor(theme.id, false, false).fontMono).toBe(theme.fonts.mono);
      const root = document.createElement("div");
      applyGameTheme(theme.id, false, false, root);
      expect(root.style.getPropertyValue("--wg-font-display")).toBe(theme.fonts.display);
      expect(root.style.getPropertyValue("--wg-font-body")).toBe(theme.fonts.body);
      expect(root.style.getPropertyValue("--ch-font-mono")).toBe(theme.fonts.mono);
    }
  });

  it("keeps the Shatranj heading treatment exactly and gives the others their own", () => {
    expect(appThemeOf("shatranj").type).toMatchObject({
      track: "1",
      headCase: "uppercase",
      headStyle: "normal",
      btnCase: "uppercase",
    });
    expect(appThemeOf("paper").type).toMatchObject({
      headStyle: "italic",
      headCase: "none",
      track: "0",
    });
    expect(appThemeOf("tournament-hall").type.headCase).toBe("none");
    expect(appThemeOf("midnight").type.btnCase).toBe("none");
    const root = document.createElement("div");
    applyGameTheme("paper", false, false, root);
    expect(root.style.getPropertyValue("--ch-head-style")).toBe("italic");
    expect(root.style.getPropertyValue("--ch-head-case")).toBe("none");
    expect(root.style.getPropertyValue("--ch-track")).toBe("0");
  });

  it("keeps the Shatranj faces under high contrast whatever the theme", () => {
    expect(highContrastTheme.fontDisplay).toBe(appThemeOf("shatranj").fonts.display);
    expect(gameTokensFor("paper", true, false).fontMono).toBe(appThemeOf("shatranj").fonts.mono);
    const root = document.createElement("div");
    applyGameTheme("paper", true, false, root);
    expect(root.style.getPropertyValue("--wg-font-display")).toBe('"Cinzel", serif');
  });

  it("loads only the families a theme names", () => {
    expect(families("shatranj")).toEqual(["Cinzel", "Inter", "JetBrains Mono"]);
    expect(families("tournament-hall")).toEqual(["Fraunces", "Inter", "JetBrains Mono"]);
    expect(families("midnight")).toEqual(["Space Grotesk", "JetBrains Mono"]);
    expect(families("paper")).toEqual(["Newsreader", "Inter", "IBM Plex Mono"]);
    expect(facesFor(appThemeOf("paper").fonts)).toHaveLength(5);
    expect(familyOf('"Space Grotesk", sans-serif')).toBe("Space Grotesk");
  });
});

describe("loading a theme's faces", () => {
  beforeEach(() => {
    for (const style of document.head.querySelectorAll('style[id^="ch-font-"]')) style.remove();
  });

  it("adds one rule per face once and asks the Font Loading API for each", async () => {
    const load = vi.fn(async () => []);
    const doc = fontDoc({ load });
    const faces = facesFor(appThemeOf("paper").fonts);
    const result = await loadFaces(faces, doc);
    expect(result.failed).toEqual([]);
    expect(injected()).toHaveLength(5);
    expect(load).toHaveBeenCalledWith('italic 200 1em "Newsreader"');
    expect(load).toHaveBeenCalledWith('normal 600 1em "IBM Plex Mono"');
    await loadFaces(faces, doc);
    expect(injected()).toHaveLength(5);
    const css = [...document.head.querySelectorAll('style[id^="ch-font-"]')]
      .map((style) => style.textContent)
      .join("\n");
    expect(css).toContain("font-display: swap");
    expect(css).not.toContain("Cinzel");
  });

  it("reports a family whose load fails without throwing", async () => {
    const doc = fontDoc({ load: async () => Promise.reject(new Error("no")) });
    const result = await loadFaces(facesFor(appThemeOf("midnight").fonts), doc);
    expect(result.failed).toEqual(["Space Grotesk", "JetBrains Mono"]);
  });

  it("boot loads only the saved theme's faces", async () => {
    for (const id of ["paper", "midnight"] as const) {
      const services = createServices({ delayMs: 0 });
      await services.start();
      services.state.setAppTheme(id);
      await services.store.flush();
      const register = vi.fn(async () => ({ families: [], failed: [] }));
      const boot = createBoot(services, { register, urls: () => [] });
      await boot(() => undefined);
      expect(register).toHaveBeenCalledTimes(1);
      const loaded = (register.mock.calls[0] as unknown as [{ family: string }[]])[0];
      expect([...new Set(loaded.map((face) => face.family))]).toEqual(families(id));
    }
  });
});

describe("picking a theme in settings", () => {
  let mounted: Mounted | null = null;
  beforeEach(() => {
    for (const style of document.head.querySelectorAll('style[id^="ch-font-"]')) style.remove();
  });
  afterEach(() => {
    mounted?.unmount();
    mounted = null;
    removeAnimate();
    document.body.replaceChildren();
  });

  it("loads that theme's faces and no others", async () => {
    const test = await createTestEnv({
      route: { name: "settingsSection", params: { section: "appearance" } },
    });
    mounted = await mountApp(test.env);
    await flush();
    const root = mounted.container;
    const pick = (id: string) => root.querySelector(`[data-app-theme="${id}"]`);
    expect(injected()).toEqual([]);
    await click(pick("paper"));
    const paper = injected().join(" ");
    expect(paper).toContain("newsreader");
    expect(paper).toContain("ibm-plex-mono");
    expect(paper).toContain("inter");
    expect(paper).not.toMatch(/cinzel|fraunces|space-grotesk|jetbrains/);
    await click(pick("midnight"));
    const midnight = injected().join(" ");
    expect(midnight).toContain("space-grotesk");
    expect(midnight).toContain("jetbrains");
    expect(midnight).not.toMatch(/cinzel|fraunces/);
    expect(document.documentElement.style.getPropertyValue("--wg-font-display")).toBe(
      '"Space Grotesk", sans-serif',
    );
  });
});
