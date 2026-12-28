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
