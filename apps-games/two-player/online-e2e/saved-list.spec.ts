import { expect, test } from "@playwright/test";
import { lobbyFixture } from "../../../packages/duo-protocol/src/lobby-fixture";
import { button } from "./group-helpers";

test("saved rooms paginate in recent order and keep Edit profile together at 320px", async ({
  page,
}) => {
  await page.setViewportSize({ width: 320, height: 568 });
  await page.goto("/");
  await page.evaluate(() => {
    const recents = Array.from({ length: 7 }, (_, i) => String(7 - i).repeat(64));
    for (const room of recents)
      localStorage.setItem(
        "duo.saved.v1." + room,
        JSON.stringify({ secret: "f".repeat(64), member: "a".repeat(64) }),
      );
    localStorage.setItem("duo.recent.v1", JSON.stringify(recents));
    localStorage.setItem(
      "duo.phone.profile",
      JSON.stringify({ name: "WillowMoonlightRiver", avatar: "★", color: "gold" }),
    );
  });
  let count = 0;
  await page.route("**/summary", async (route) => {
    count++;
    const n = Number(new URL(route.request().url()).pathname.split("/").at(-2)?.[0]);
    const standings = structuredClone(lobbyFixture.pair);
    standings.lastPlayedAt = n * 86400000;
    standings.players[1]!.profile.name = "WillowMoonlightRive" + n;
    await route.fulfill({
      json: { you: standings.ownerId, standings, turn: null, unfinished: null },
    });
  });
  await page.reload();
  await page.getByRole("button", { name: /One Phone/ }).click();
  await expect(page.locator(".your-open")).toHaveCount(6);
  expect(count).toBe(6);
  await expect(page.locator(".your-open").first()).toContainText("WillowMoonlightRive7");
  expect(
    await page
      .getByText("Edit profile", { exact: true })
      .evaluate((el) => el.getClientRects().length),
  ).toBe(1);
  await button(page, "Show more").click();
  await expect(page.locator(".your-open")).toHaveCount(7);
  expect(count).toBe(7);
  await expect(button(page, "Show more")).toHaveCount(0);
});
