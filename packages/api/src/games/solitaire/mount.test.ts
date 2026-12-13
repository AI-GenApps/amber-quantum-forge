import { describe, expect, it } from "vitest";
import { app } from "../../index";

describe("solitaire is mounted under /games/solitaire in the API app", () => {
  it.each([
    ["GET", "/games/solitaire/profile"],
    ["GET", "/games/solitaire/save"],
    ["PUT", "/games/solitaire/save"],
    ["POST", "/games/solitaire/daily/result"],
    ["GET", "/games/solitaire/daily/leaderboard?variant=klondike"],
    ["DELETE", "/games/solitaire/account"],
  ])("%s %s is served by the game routes and closed without a token", async (method, path) => {
    const res = await app.request(path, { method });
    expect(res.status).toBe(401);
    expect(((await res.json()) as { error: { code: string } }).error.code).toBe(
      "solitaire_authentication_required",
    );
  });
});
