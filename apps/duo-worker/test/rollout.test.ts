import { expect, it } from "bun:test";
import { games } from "../src/http";
import { admit } from "../src/rollout";

it("keeps the same browser in its rollout cohort and fails closed", async () => {
  const request = new Request("https://example.test", {
    headers: { Cookie: "__Host-duo-bucket=12" },
  });
  for (const percent of [0, 5, 12, 25, 100, 101]) {
    const result = await admit(request, percent, async () => Response.json({ ok: true }));
    expect(result.ok).toBe(percent === 25 || percent === 100);
  }
  expect(games({ GAMES: "poker,tic-tac-toe" })).toEqual(["tic-tac-toe"]);
});
