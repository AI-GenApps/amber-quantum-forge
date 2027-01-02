import { expect, it } from "vitest";
import { roomName, roomStyle, savedCommand } from "./saved-party";

it("normalises spaces, permits plain text and counts visible graphemes", () => {
  expect(roomName.parse("    Friday   friends  ")).toBe("Friday friends");
  expect(roomName.parse("  ")).toBe("");
  expect(roomName.parse("<b>hello</b>")).toBe("<b>hello</b>");
  for (const cluster of ["👩🏽‍🚀", "e\u0301", "🇮🇳"]) {
    expect(roomName.parse(cluster.repeat(24))).toBe(cluster.repeat(24));
    expect(roomName.safeParse(cluster.repeat(25)).success).toBe(false);
  }
});
it("rejects malformed or invisible names and unknown style fields on the wire", () => {
  const edit = (patch: unknown) =>
    savedCommand.safeParse({
      type: "editRoom",
      authorityEpoch: 1,
      requestId: "a".repeat(64),
      patch,
    }).success;
  for (const name of [
    "\u0000",
    "\t",
    "\r",
    "\u0085",
    "\u200f",
    "\u202e",
    "\u2066",
    "\u2029",
    "\ud800",
    "\u200b",
  ])
    expect(edit({ name })).toBe(false);
  for (const patch of [{ avatar: "x" }, { color: "red" }, { ownerId: "x" }, { name: 2 }])
    expect(edit(patch)).toBe(false);
  expect(edit({ color: "mint" })).toBe(true);
});
it("takes one of three word languages, in the room style and with a selection", () => {
  const rev = { revision: 1, generation: 0 };
  for (const content of ["en", "es", "pt-BR"]) {
    expect(roomStyle.safeParse({ content }).success).toBe(true);
    expect(
      savedCommand.safeParse({ type: "select", game: "impostor", content, ...rev }).success,
    ).toBe(true);
  }
  expect(roomStyle.safeParse({ content: "fr" }).success).toBe(false);
});
it("takes one of two Truco rule sets, in the room style and with a selection", () => {
  const rev = { revision: 1, generation: 0 };
  const select = (truco: string) =>
    savedCommand.safeParse({ type: "select", game: "truco", truco, ...rev }).success;
  for (const truco of ["ar", "br"]) {
    expect(roomStyle.safeParse({ truco }).success).toBe(true);
    expect(select(truco)).toBe(true);
  }
  expect(roomStyle.safeParse({ truco: "uy" }).success).toBe(false);
  expect(select("uy")).toBe(false);
});
