import { describe, expect, it } from "vitest";
import { defaultSave, defaultSettings } from "../../src/save/defaults";
import { migrateSaveData } from "../../src/save/migrations";
import { validateSave } from "../../src/save/schema";
import { patchSettings, selectAppTheme } from "../../src/state/actions";

describe("the appTheme setting", () => {
  it("defaults to Shatranj Royale", () => {
    expect(defaultSettings().appTheme).toBe("shatranj");
    expect(defaultSave().settings.appTheme).toBe("shatranj");
    expect(defaultSettings().matchAppTheme).toBe(false);
    expect(defaultSave().settings.matchAppTheme).toBe(false);
  });

  it("keeps a valid stored theme and turns an unknown one into the default", () => {
    for (const id of ["shatranj", "tournament-hall", "midnight", "paper"]) {
      expect(validateSave({ settings: { appTheme: id } }).settings.appTheme).toBe(id);
    }
    for (const bad of ["neon", "", 3, null, undefined, {}, ["paper"]]) {
      expect(validateSave({ settings: { appTheme: bad } }).settings.appTheme).toBe("shatranj");
    }
  });

  it("defaults missing or invalid app icon matching to off", () => {
    expect(validateSave({ settings: {} }).settings.matchAppTheme).toBe(false);
    expect(validateSave({ settings: { matchAppTheme: true } }).settings.matchAppTheme).toBe(true);
    for (const bad of ["true", 1, null, {}, []]) {
      expect(validateSave({ settings: { matchAppTheme: bad } }).settings.matchAppTheme).toBe(false);
    }
  });

  it("is migration-safe: saves written before the setting existed load with the default", () => {
    const old = defaultSave();
    const { appTheme: _removed, ...settings } = old.settings;
    const legacy = { ...old, settings };
    expect(validateSave(legacy).settings.appTheme).toBe("shatranj");
    const migrated = migrateSaveData(legacy, 1) as { settings: Record<string, unknown> };
    expect(validateSave(migrated).settings.appTheme).toBe("shatranj");
    expect(validateSave({}).settings.appTheme).toBe("shatranj");
    const round = validateSave(
      JSON.parse(JSON.stringify(validateSave({ settings: { appTheme: "paper" } }))),
    );
    expect(round.settings.appTheme).toBe("paper");
  });

  it("rejects an unknown theme when patching the settings", () => {
    const save = patchSettings(defaultSave(), { appTheme: "paper" });
    expect(save.settings.appTheme).toBe("paper");
    const bad = patchSettings(save, { appTheme: "neon" as never });
    expect(bad.settings.appTheme).toBe("paper");
  });

  it("switches to the matching board and pieces when a theme is picked", () => {
    const pairs = [
      ["tournament-hall", "tournament-hall", "tournament-hall"],
      ["midnight", "midnight-arena", "midnight-arena"],
      ["paper", "paper-edition", "paper-edition"],
      ["shatranj", "shatranj", "royale"],
    ] as const;
    let save = defaultSave();
    for (const [id, board, pieces] of pairs) {
      save = selectAppTheme(save, id);
      expect(save.settings).toMatchObject({ appTheme: id, boardTheme: board, pieceSet: pieces });
    }
    expect(selectAppTheme(save, "neon")).toBe(save);
  });

  it("clears icon matching in the state action so non-UI theme changes cannot leave a stale match", () => {
    const matched = patchSettings(defaultSave(), { matchAppTheme: true });
    expect(selectAppTheme(matched, "paper").settings.matchAppTheme).toBe(false);
  });

  it("lets the board and pieces be changed separately afterwards", () => {
    const paper = selectAppTheme(defaultSave(), "paper");
    const custom = patchSettings(paper, { boardTheme: "tournament-green", pieceSet: "club" });
    expect(custom.settings).toMatchObject({
      appTheme: "paper",
      boardTheme: "tournament-green",
      pieceSet: "club",
    });
  });
});
