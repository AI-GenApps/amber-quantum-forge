import { expect, test, vi } from "vitest";
import { listen, offer } from "./launch";

test("coalesces duplicate cold and warm launch actions", () => {
  const receive = vi.fn();
  offer({ slug: "chess" });
  listen(receive);
  offer({ slug: "chess" });
  expect(receive).toHaveBeenCalledTimes(1);
  offer({ invite: "test" });
  offer({ invite: "test" });
  expect(receive).toHaveBeenCalledTimes(2);
});

test("accepts only current-origin invitations and keeps both QR formats", async () => {
  vi.stubEnv("VITE_DUO_ORIGIN", "https://rooms.example");
  vi.stubEnv("VITE_DUO_PARTY", "true");
  vi.resetModules();
  try {
    const { invitation } = await import("../../two-player-shared/src/online/Scanner");
    const token = "a".repeat(64) + "." + "b".repeat(64);
    for (const path of ["/", "/join"]) {
      expect(invitation("https://rooms.example" + path + "#join=" + token)).toBe(token);
      expect(invitation("https://rooms.example" + path + "#party=" + token)).toBe("party=" + token);
    }
    for (const base of [
      "https://rooms.example/other",
      "https://other.example/join",
      "https://foo@rooms.example/join",
      "http://rooms.example/join",
      "https://rooms.example/join?ref=bad",
      "capacitor://thumbfoolery.localhost/join",
    ]) {
      expect(invitation(base + "#join=" + token)).toBeNull();
    }
  } finally {
    vi.unstubAllEnvs();
    vi.resetModules();
  }
});

test.each([
  "production",
  "staging",
] as const)("isolates %s invitations for both link formats", async (mode) => {
  const { production, legacy, staging } = await import("../release.json");
  const live = mode === "production";
  const accepted = live ? [production, legacy] : [staging];
  const refused = live ? [staging] : [production, legacy];
  vi.stubEnv("MODE", mode);
  vi.stubEnv("VITE_DUO_ORIGIN", live ? production : staging);
  vi.stubEnv("VITE_DUO_ALIAS", live ? legacy : "");
  vi.stubEnv("VITE_DUO_OTHER", refused.join(","));
  vi.stubEnv("VITE_DUO_PARTY", "true");
  vi.stubEnv("VITE_DUO_MOBILE", "true");
  vi.resetModules();
  try {
    const { environmentError, invitation } = await import(
      "../../two-player-shared/src/online/Scanner"
    );
    const { inviteLink } = await import("../../two-player-shared/src/online/origin");
    const token = "a".repeat(64) + "." + "b".repeat(64);
    for (const type of ["party", "join"] as const) {
      expect(inviteLink(type, "a".repeat(64), "b".repeat(64))).toBe(
        accepted[0] + "/join#" + type + "=" + token,
      );
      for (const path of ["/", "/join"]) {
        const suffix = path + "#" + type + "=" + token;
        for (const origin of accepted)
          expect(invitation(origin + suffix)).toBe(type === "party" ? "party=" + token : token);
        for (const origin of refused) {
          expect(invitation(origin + suffix)).toBeNull();
          expect(environmentError(origin + suffix)).toContain(live ? "staging" : "production");
        }
        for (const origin of [
          production + ".example",
          legacy + ":8080",
          "https://games.w3dev.app@evil.test",
          "https://sub.games.w3dev.app",
          "http://games.w3dev.app",
        ])
          expect(invitation(origin + suffix)).toBeNull();
      }
    }
  } finally {
    vi.unstubAllEnvs();
    vi.resetModules();
  }
});

test("TV links stay on the configured origin and do not become player invites", async () => {
  vi.stubEnv("VITE_DUO_ORIGIN", "https://rooms.example");
  vi.resetModules();
  try {
    const { tvLink } = await import("../../two-player-shared/src/online/tvLink");
    const { invitation } = await import("../../two-player-shared/src/online/Scanner");
    const link = "https://rooms.example/join#tv=K7M4PQ";
    expect(tvLink(link)).toBe("K7M4PQ");
    expect(invitation(link)).toBeNull();
    expect(tvLink(link.replace("rooms", "other"))).toBeNull();
    expect(tvLink(link + "A")).toBeNull();
  } finally {
    vi.unstubAllEnvs();
    vi.resetModules();
  }
});
