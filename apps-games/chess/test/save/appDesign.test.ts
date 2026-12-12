import { createMemoryAdapter } from "@web-games/kit";
import { describe, expect, it } from "vitest";
import { defaultSave, SAVE_VERSION, validateSave } from "../../src/save/schema";
import { createChessStore } from "../../src/save/store";
import { selectAppDesign } from "../../src/state/actions";

describe("saved app design", () => {
  it("leaves design absent for fresh and legacy saves", () => {
    const fresh = defaultSave();
    expect(fresh.settings).not.toHaveProperty("appDesign");
    expect(validateSave(JSON.parse(JSON.stringify(fresh))).settings).not.toHaveProperty(
      "appDesign",
    );
    expect(SAVE_VERSION).toBe(2);
  });

  it("accepts only the two supported designs without changing the save version", () => {
    expect(validateSave({ settings: { appDesign: "classic" } }).settings.appDesign).toBe("classic");
    expect(validateSave({ settings: { appDesign: "studio" } }).settings.appDesign).toBe("studio");
    expect(validateSave({ settings: { appDesign: "wide" } }).settings).not.toHaveProperty(
      "appDesign",
    );
  });

  it("pairs the first Studio choice with Midnight when the current palette is Shatranj", () => {
    const before = defaultSave();
    const after = selectAppDesign(before, "studio");
    expect(after.settings).toMatchObject({
      appDesign: "studio",
      appTheme: "midnight",
      boardTheme: "midnight-arena",
      pieceSet: "midnight-arena",
    });
    expect({ ...after, settings: before.settings }).toEqual(before);
  });

  it("keeps custom cosmetics when pairing Studio with Midnight", () => {
    const before = {
      ...defaultSave(),
      settings: {
        ...defaultSave().settings,
        boardTheme: "tournament-green",
        pieceSet: "club",
      },
    };
    const after = selectAppDesign(before, "studio");
    expect(after.settings).toMatchObject({
      appDesign: "studio",
      appTheme: "midnight",
      boardTheme: "tournament-green",
      pieceSet: "club",
    });
  });

  it("keeps a non-default app theme when Studio is selected", () => {
    const before = {
      ...defaultSave(),
      settings: {
        ...defaultSave().settings,
        appTheme: "paper" as const,
        boardTheme: "tournament-green",
        pieceSet: "club",
      },
      rating: { rating: 1200, peak: 1250, ratedGames: 8 },
    };
    const after = selectAppDesign(before, "studio");
    expect(after.settings).toMatchObject({
      appDesign: "studio",
      appTheme: "paper",
      boardTheme: "tournament-green",
      pieceSet: "club",
    });
    expect(after.rating).toEqual(before.rating);
  });

  it("does not re-pair a palette when the layout changes later", () => {
    const before = selectAppDesign(defaultSave(), "classic");
    const after = selectAppDesign(before, "studio");
    expect(after.settings).toMatchObject({
      appDesign: "studio",
      appTheme: "shatranj",
      boardTheme: "shatranj",
      pieceSet: "royale",
    });
  });

  it("persists the selected design across a new store instance", async () => {
    const adapter = createMemoryAdapter();
    const first = createChessStore(adapter, { delayMs: 0 });
    await first.load();
    first.update((save) => selectAppDesign(save, "classic"));
    await first.flush();
    const second = createChessStore(adapter, { delayMs: 0 });
    await second.load();
    expect(second.get().settings.appDesign).toBe("classic");
  });
});
