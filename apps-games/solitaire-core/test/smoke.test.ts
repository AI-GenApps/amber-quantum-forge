import { describe, expect, it } from "vitest";
import { GAME_ID, VARIANT_IDS, version } from "../src/index";

describe("solitaire core", () => {
  it("exports the game id and a semver version", () => {
    expect(GAME_ID).toBe("solitaire");
    expect(version).toMatch(/^\d+\.\d+\.\d+$/);
  });

  it("names the three variants", () => {
    expect([...VARIANT_IDS]).toEqual(["klondike", "spider", "freecell"]);
  });
});
