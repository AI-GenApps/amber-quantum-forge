import { describe, expect, it } from "vitest";
import {
  editablePart,
  fullUsername,
  isGeneratedUsername,
  prefixedFor,
  validUsername,
} from "../../src/online/username";

describe("username rules (client mirror of the server)", () => {
  it("accepts 3-20 letters, digits and _, starting with a letter or digit", () => {
    for (const name of ["abc", "Shah_Mat", "9lives", "  Bob  ", "a".repeat(20)]) {
      expect(validUsername(name, "google"), name).toBe(true);
    }
    for (const name of ["ab", "a".repeat(21), "_abc", "Shah Mat", "<b>bold</b>", "é_é_é", ""]) {
      expect(validUsername(name, "apple"), name).toBe(false);
    }
  });

  it("keeps guest_ for guests: they type 3-14 characters after it", () => {
    expect(prefixedFor("guest")).toBe(true);
    expect(prefixedFor("google")).toBe(false);
    expect(validUsername("abc", "guest")).toBe(true);
    expect(validUsername("a".repeat(14), "guest")).toBe(true);
    expect(validUsername("a".repeat(15), "guest")).toBe(false);
    expect(validUsername("ab", "guest")).toBe(false);
    expect(validUsername("a b", "guest")).toBe(false);
    expect(fullUsername(" Rook ", "guest")).toBe("guest_Rook");
    expect(fullUsername(" Rook ", "google")).toBe("Rook");
    expect(editablePart("guest_Rook", "guest")).toBe("Rook");
    expect(editablePart("Rook", "guest")).toBe("Rook");
    expect(editablePart("guest_Rook", "google")).toBe("guest_Rook");
  });

  it("refuses guest_ to everyone else, in any case", () => {
    for (const kind of ["apple", "google", "other"] as const) {
      expect(validUsername("guest_pal", kind)).toBe(false);
      expect(validUsername("GUEST_pal", kind)).toBe(false);
      expect(validUsername("guestpal", kind)).toBe(true);
    }
  });

  it("knows the generated names the lobby asks to replace", () => {
    expect(isGeneratedUsername("player1234")).toBe(true);
    expect(isGeneratedUsername("guest_player1234")).toBe(true);
    expect(isGeneratedUsername("Player1234")).toBe(true);
    expect(isGeneratedUsername("player12345")).toBe(false);
    expect(isGeneratedUsername("Alice")).toBe(false);
  });
});
