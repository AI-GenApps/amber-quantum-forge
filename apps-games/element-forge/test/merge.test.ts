import { emptySave, type Save, validateSave } from "@web-games/element-forge-core";
import { describe, expect, it } from "vitest";
import { mergeProfiles, summarizeProfile } from "../src/online/merge";

const save = (change: Partial<Save>): Save => ({ ...emptySave(), ...change });

describe("cloud save merge", () => {
  it("keeps this device when both copies are equal", () => {
    const a = save({ best: 500, book: 0b111 });
    expect(mergeProfiles(a, { ...a })).toEqual({ choice: "local" });
  });

  it("keeps this device when it already has everything the cloud has", () => {
    const local = save({ best: 900, bestTier: 6, games: 9, book: 0b1111111, catalysts: 4 });
    const server = save({ best: 300, bestTier: 3, games: 4, book: 0b1111, catalysts: 1 });
    expect(mergeProfiles(local, server)).toEqual({ choice: "local" });
  });

  it("takes the cloud copy when it has everything this device has", () => {
    const local = save({ best: 100, games: 1, book: 0b11 });
    const server = save({ best: 800, bestTier: 5, games: 6, book: 0b111111, catalysts: 2 });
    expect(mergeProfiles(local, server)).toEqual({ choice: "server" });
  });

  it("merges two devices: highest best score, union of the collection book", () => {
    const local = save({ best: 1200, bestTier: 4, games: 5, book: 0b0011111, catalysts: 3 });
    const server = save({ best: 800, bestTier: 6, games: 8, book: 0b1110011, catalysts: 1 });
    const result = mergeProfiles(local, server);
    expect(result.choice).toBe("merged");
    if (result.choice !== "merged") return;
    expect(result.save).toEqual({
      version: emptySave().version,
      best: 1200,
      bestTier: 6,
      games: 8,
      book: 0b1111111,
      catalysts: 3,
    });
  });

  it("never loses a discovered element: every bit of either book survives", () => {
    const local = save({ book: 0b100000000001 });
    const server = save({ book: 0b000000100010 });
    const result = mergeProfiles(local, server);
    expect(result.choice).toBe("merged");
    if (result.choice === "merged") expect(result.save.book).toBe(0b100000100011);
  });

  it("is symmetric and its output passes the core validation", () => {
    const a = save({ best: 40, games: 7, book: 0b1, bestTier: 1 });
    const b = save({ best: 90, games: 2, book: 0b10, bestTier: 2 });
    const ab = mergeProfiles(a, b);
    const ba = mergeProfiles(b, a);
    expect(ab.choice).toBe("merged");
    expect(ba.choice).toBe("merged");
    if (ab.choice !== "merged" || ba.choice !== "merged") return;
    expect(ab.save).toEqual(ba.save);
    expect(validateSave(ab.save).ok).toBe(true);
  });

  it("summarises a profile in one line", () => {
    expect(summarizeProfile(save({ games: 3, best: 1500 }))).toBe("3 games, best score 1500");
  });
});
