import { describe, expect, it } from "vitest";
import { app } from "../../index";

describe("match service routes are mounted under /games in the API app", () => {
  it("serves the advance endpoint ahead of the generic game routes (401 without a signature)", async () => {
    const res = await app.request("/games/internal/advance", { method: "POST", body: "{}" });
    expect([401, 503]).toContain(res.status);
    expect(((await res.json()) as { error: string }).error).toMatch(
      /invalid_signature|advance_unavailable/,
    );
  });

  it("fails the cron sweep and prune closed without CRON_SECRET", async () => {
    for (const path of ["/games/match/cron/sweep-deadlines", "/games/match/cron/prune"]) {
      const res = await app.request(path);
      expect(res.status).toBe(401);
      expect(await res.json()).toEqual({ error: "unauthorized" });
    }
  });

  it("keeps the relay token route behind the relay flag and falls through for other paths", async () => {
    const res = await app.request("/games/ludo/matches/m1/relay-token", { method: "POST" });
    expect(res.status).toBe(503);
    expect(await res.json()).toEqual({ error: "relay_disabled" });
    // Existing per-game routes are unaffected by the earlier mount.
    const chess = await app.request("/games/chess/profile");
    expect(chess.status).toBe(401);
    expect(((await chess.json()) as { error: { code: string } }).error.code).toBe(
      "chess_authentication_required",
    );
  });
});
