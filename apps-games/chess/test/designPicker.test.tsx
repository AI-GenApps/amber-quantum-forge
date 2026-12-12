import { afterEach, describe, expect, it } from "vitest";
import { click, createTestEnv, flush, type Mounted, mountApp, removeAnimate } from "./helpers/env";
import { saveOf } from "./helpers/play";

let mounted: Mounted | null = null;
afterEach(() => {
  mounted?.unmount();
  mounted = null;
  removeAnimate();
  document.body.replaceChildren();
});

describe("design picker", () => {
  it("shows Studio first with the real Studio motif and Classic key art", async () => {
    const test = await createTestEnv({ route: { name: "designPicker" } });
    mounted = await mountApp(test.env);
    await flush();
    const root = mounted.container;
    expect(
      [...root.querySelectorAll("[data-design-option]")].map((item) =>
        item.getAttribute("data-design-option"),
      ),
    ).toEqual(["studio", "classic"]);
    expect(
      root.querySelector('[data-design-preview="studio"] .ch-design-studio-artwork'),
    ).not.toBeNull();
    expect(
      root.querySelector('[data-design-preview="classic"] .ch-design-classic-key-art'),
    ).not.toBeNull();
    expect(
      root.querySelector<HTMLInputElement>('[data-design-option="studio"] input')?.checked,
    ).toBe(false);
    expect(
      root.querySelector<HTMLInputElement>('[data-design-option="classic"] input')?.checked,
    ).toBe(false);
  });

  it("switches layout live from Settings and leaves palette, cosmetics and progress untouched", async () => {
    const test = await createTestEnv({
      route: { name: "settingsSection", params: { section: "appearance" } },
      save: (base) => ({
        ...base,
        settings: {
          ...base.settings,
          appDesign: "classic",
          appTheme: "paper",
          boardTheme: "tournament-green",
          pieceSet: "club",
        },
        rating: { rating: 1210, peak: 1300, ratedGames: 16 },
      }),
    });
    mounted = await mountApp(test.env);
    await flush();
    const root = mounted.container;
    expect(root.querySelector(".ch-app")?.getAttribute("data-app-design")).toBe("classic");
    await click(root.querySelector('[data-design-option="studio"]'));
    expect(root.querySelector(".ch-app")?.getAttribute("data-app-design")).toBe("studio");
    expect(saveOf(test)).toMatchObject({
      rating: { rating: 1210, peak: 1300, ratedGames: 16 },
      settings: {
        appDesign: "studio",
        appTheme: "paper",
        boardTheme: "tournament-green",
        pieceSet: "club",
      },
    });
    await click(root.querySelector('[data-design-option="classic"]'));
    expect(root.querySelector(".ch-app")?.getAttribute("data-app-design")).toBe("classic");
    expect(saveOf(test).settings.appTheme).toBe("paper");
  });
});
