import { describe, expect, it } from "vitest";
import { GAME_ID, version } from "../src/index";

describe("chess core", () => {
  it("exports the game id and a semver version", () => {
    expect(GAME_ID).toBe("chess");
    expect(version).toMatch(/^\d+\.\d+\.\d+$/);
  });
});
