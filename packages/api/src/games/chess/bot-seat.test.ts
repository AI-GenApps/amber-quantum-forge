import { describe, expect, it } from "vitest";
import { botPersonaFor, botSeatUid, chessPersonaName } from "./bot-seat";
import { isValidUsername } from "./username";

const HUMAN = { nickname: "player1234", rating: 1200 };
const FREE = async () => false;

describe("bot seat uid", () => {
  it("has the length and alphabet of a Firebase uid, with mixed case", () => {
    const uids = Array.from({ length: 50 }, (_, n) => botSeatUid(`match-${n}`, "black"));
    for (const uid of uids) expect(uid).toMatch(/^[A-Za-z0-9]{28}$/);
    expect(uids.some((uid) => /[a-z]/.test(uid) && /[A-Z]/.test(uid))).toBe(true);
    expect(uids.filter((uid) => /^[0-9a-f]{28}$/.test(uid))).toEqual([]);
  });

  it("is stable for a match and colour", () => {
    expect(botSeatUid("m", "white")).toBe(botSeatUid("m", "white"));
    expect(botSeatUid("m", "white")).not.toBe(botSeatUid("m", "black"));
  });
});

describe("bot persona name", () => {
  it("turns the handle style with a dot into one chess allows", () => {
    expect(chessPersonaName("Riya.07")).toBe("Riya_07");
    expect(chessPersonaName("Riya")).toBe("Riya");
    expect(chessPersonaName("Al")).toBeNull();
  });

  it("is a valid username for every match", async () => {
    for (let n = 0; n < 300; n++) {
      const persona = await botPersonaFor(`match-${n}`, n % 2 ? "white" : "black", HUMAN, FREE);
      expect(isValidUsername(persona.name, "other"), persona.name).toBe(true);
    }
  });

  it("is the same on every call and moves on from a name a live player has", async () => {
    const first = await botPersonaFor("match-7", "black", HUMAN, FREE);
    expect(await botPersonaFor("match-7", "black", HUMAN, FREE)).toEqual(first);
    const other = await botPersonaFor(
      "match-7",
      "black",
      HUMAN,
      async (name) => name === first.name,
    );
    expect(other.name).not.toBe(first.name);
    expect(isValidUsername(other.name, "other")).toBe(true);
  });

  it("numbers a name when every drawn one is taken", async () => {
    const seen = new Set<string>();
    const persona = await botPersonaFor("match-7", "black", HUMAN, async (name) => {
      seen.add(name);
      return !/_\d\d$/.test(name) || seen.size < 14;
    });
    expect(isValidUsername(persona.name, "other")).toBe(true);
    expect(persona.name).toMatch(/_\d\d$/);
  });
});
