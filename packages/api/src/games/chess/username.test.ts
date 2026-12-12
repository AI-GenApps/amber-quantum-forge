import { describe, expect, it } from "vitest";
import {
  isGeneratedUsername,
  isValidUsername,
  parseUsername,
  randomDefaultUsername,
  sanitizeUsername,
  withNumberSuffix,
} from "./username";

describe("isValidUsername", () => {
  it("accepts 3-20 letters, digits and underscores starting with a letter or digit", () => {
    for (const name of ["abc", "A_b", "9lives", "Rook_Bot_2", "a".repeat(20)]) {
      expect(isValidUsername(name, "google"), name).toBe(true);
      expect(isValidUsername(name, "other"), name).toBe(true);
    }
    for (const name of ["ab", "a".repeat(21), "_abc", "a b", "a-b", "é_ab", "<abc>", ""]) {
      expect(isValidUsername(name, "apple"), name).toBe(false);
    }
  });

  it("reserves guest_ for guests, who need it and 3-14 characters after it", () => {
    expect(isValidUsername("guest_abc", "guest")).toBe(true);
    expect(isValidUsername("Guest_Alex", "guest")).toBe(true);
    expect(isValidUsername(`guest_${"a".repeat(14)}`, "guest")).toBe(true);
    expect(isValidUsername(`guest_${"a".repeat(15)}`, "guest")).toBe(false);
    expect(isValidUsername("guest_ab", "guest")).toBe(false);
    expect(isValidUsername("Alexander", "guest")).toBe(false);
    for (const kind of ["apple", "google", "other"] as const) {
      expect(isValidUsername("guest_abc", kind)).toBe(false);
      expect(isValidUsername("GUEST_abc", kind)).toBe(false);
      expect(isValidUsername("guestabc", kind)).toBe(true);
    }
  });
});

describe("parseUsername", () => {
  it("trims, keeps the casing and adds the guest prefix when missing", () => {
    expect(parseUsername({ nickname: "  Alex_9 " }, "google")).toBe("Alex_9");
    expect(parseUsername({ nickname: "Alex" }, "guest")).toBe("guest_Alex");
    expect(parseUsername({ nickname: "guest_Alex" }, "guest")).toBe("guest_Alex");
    expect(parseUsername({ nickname: "GUEST_Alex" }, "guest")).toBe("GUEST_Alex");
  });

  it("answers invalid_username (400) with a reason", () => {
    const fail = (nickname: unknown, kind: "guest" | "google" | "other") => {
      try {
        parseUsername({ nickname }, kind);
      } catch (error) {
        return error as { status: number; code: string; message: string };
      }
      throw new Error(`accepted ${String(nickname)}`);
    };
    expect(fail(undefined, "google")).toMatchObject({ status: 400, code: "invalid_username" });
    expect(fail("a b c", "google").message).toMatch(/letters, digits/);
    expect(fail("ab", "google").message).toMatch(/3-20/);
    expect(fail("guest_abc", "google").message).toMatch(/guest/);
    expect(fail("guest_xyz", "other").code).toBe("invalid_username");
    expect(fail("ab", "guest").message).toMatch(/3-14/);
    expect(fail("a".repeat(15), "guest").message).toMatch(/3-14/);
    expect(fail("a b", "guest").code).toBe("invalid_username");
  });
});

describe("sanitizeUsername", () => {
  it("cleans legacy names, keeping their casing", () => {
    expect(sanitizeUsername("Shah  Mat", "google")).toBe("Shah_Mat");
    expect(sanitizeUsername("  <b>Zoë</b>  ", "google")).toBe("bZob");
    expect(sanitizeUsername("__x__y", "google")).toBe("x__y");
    expect(sanitizeUsername("a".repeat(30), "google")).toBe("a".repeat(20));
    expect(sanitizeUsername("日本語", "google")).toBeNull();
    expect(sanitizeUsername("ab", "google")).toBeNull();
  });

  it("adds the guest prefix for guests and drops it for everyone else", () => {
    expect(sanitizeUsername("Alex", "guest")).toBe("guest_Alex");
    expect(sanitizeUsername("guest_Alex", "guest")).toBe("guest_Alex");
    expect(sanitizeUsername("guest_Alex", "google")).toBe("Alex");
    expect(sanitizeUsername("Guest_guest_Alex", "apple")).toBe("Alex");
    expect(sanitizeUsername("a".repeat(30), "guest")).toBe(`guest_${"a".repeat(14)}`);
    expect(sanitizeUsername("guest_ab", "google")).toBeNull();
  });
});

describe("generated names", () => {
  it("appends a number and keeps the whole within 20 characters", () => {
    expect(withNumberSuffix("Alex", 1)).toBe("Alex1");
    expect(withNumberSuffix("a".repeat(20), 7)).toBe(`${"a".repeat(19)}7`);
    expect(withNumberSuffix("a".repeat(20), 12)).toBe(`${"a".repeat(18)}12`);
  });

  it("defaults to player#### and guest_player####", () => {
    expect(randomDefaultUsername("guest", () => 42)).toBe("guest_player0042");
    expect(randomDefaultUsername("google", () => 9999)).toBe("player9999");
    expect(randomDefaultUsername(null, () => 7)).toBe("player0007");
    expect(isGeneratedUsername("guest_player0042")).toBe(true);
    expect(isGeneratedUsername("Player1234")).toBe(true);
    expect(isGeneratedUsername("player12345")).toBe(false);
    expect(isGeneratedUsername("Alex")).toBe(false);
  });
});
