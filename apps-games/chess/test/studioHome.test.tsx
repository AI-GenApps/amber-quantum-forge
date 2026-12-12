import { afterEach, describe, expect, it } from "vitest";
import { gameCss } from "../src/theme/styles";
import { click, createTestEnv, flush, type Mounted, mountApp, removeAnimate } from "./helpers/env";

let mounted: Mounted | null = null;

afterEach(() => {
  mounted?.unmount();
  mounted = null;
  removeAnimate();
  document.body.replaceChildren();
});

const openStudio = async () => {
  const test = await createTestEnv({
    route: { name: "home" },
    save: (base) => ({
      ...base,
      settings: { ...base.settings, appDesign: "studio" },
    }),
  });
  mounted = await mountApp(test.env);
  return mounted.container;
};

describe("Studio home", () => {
  it("shows the knight illustration, all play modes, and the shared navigation", async () => {
    const root = await openStudio();

    expect(root.querySelector(".ch-studio-home")).not.toBeNull();
    expect(root.querySelector(".ch-app")?.getAttribute("data-app-design")).toBe("studio");
    expect(root.querySelector('[data-studio-artwork="knight"]')).not.toBeNull();
    expect(root.querySelector(".studio-play-button")?.textContent).toContain("Play the computer");
    expect(root.querySelectorAll(".studio-mode")).toHaveLength(3);
    expect(root.querySelector("[data-daily-card]")?.getAttribute("aria-label")).toContain(
      "Daily puzzle",
    );
    expect(
      Array.from(root.querySelectorAll(".ch-app-nav [data-route]"), (item) =>
        item.getAttribute("data-route"),
      ),
    ).toEqual(["home", "stats", "history", "howto", "settings"]);
  });

  it("keeps the shared navigation active on Settings", async () => {
    const root = await openStudio();
    const settings = root.querySelector('.ch-app-nav [data-route="settings"]');

    await click(settings);

    expect(root.querySelector('[data-screen="settings"]')).not.toBeNull();
    expect(settings?.getAttribute("aria-current")).toBe("page");
  });

  it("routes Studio mode cards and the daily puzzle to their existing destinations", async () => {
    const root = await openStudio();

    await click(root.querySelector('[data-mode="online"]'));
    expect(root.querySelector('[data-screen="online"]')).not.toBeNull();
    mounted?.unmount();

    const passRoot = await openStudio();
    await click(passRoot.querySelector('[data-mode="pass"]'));
    expect(passRoot.querySelector('[data-screen="setup"]')).not.toBeNull();
    mounted?.unmount();

    const puzzleRoot = await openStudio();
    await click(puzzleRoot.querySelector('[data-mode="puzzles"]'));
    expect(puzzleRoot.querySelector('[data-screen="chapters"]')).not.toBeNull();
    mounted?.unmount();

    const dailyRoot = await openStudio();
    await click(dailyRoot.querySelector("[data-daily-card]"));
    await flush();
    expect(dailyRoot.querySelector('[data-screen="daily"]')).not.toBeNull();
  });

  it("starts an AI match from the primary action", async () => {
    const root = await openStudio();

    await click(root.querySelector(".studio-play-button"));
    expect(root.querySelector('[data-screen="setup"]')).not.toBeNull();
  });

  it("uses flat, design-scoped styles for the game, setup, and settings screens", () => {
    expect(gameCss).toContain('.ch-app[data-app-design="studio"] .ch-backdrop { display: none; }');
    expect(gameCss).toContain('.ch-app[data-app-design="studio"] .ch-game .ch-board-frame');
    expect(gameCss).toContain('.ch-app[data-app-design="studio"] .ch-setup .ch-persona');
    expect(gameCss).toContain(
      '.ch-app[data-app-design="studio"] .ch-screen[data-screen="settings"]',
    );
  });
});
