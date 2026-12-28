import { expect, type Page, test } from "@playwright/test";
import { endpoint, type Metric, metric } from "@repo/duo-protocol/metrics";

test.skip(process.env.DUO_METRICS_TEST !== "1", "Requires the opt-in analytics build");

async function listen(page: Page) {
  const events: Metric[] = [];
  await page.route("**" + endpoint, async (route) => {
    const req = route.request();
    expect(req.headers().referer).toBeUndefined();
    expect(req.headers().cookie).toBeUndefined();
    expect(req.headers()["x-duo-environment"]).toBe("staging");
    events.push(metric.parse(req.postDataJSON()));
    await route.fulfill({ status: 202 });
  });
  return events;
}
async function toggle(page: Page) {
  await page.goto("/");
  await page.getByTestId("open-settings").click();
  await page.getByRole("switch", { name: "Share two-phone statistics" }).click();
  await page.getByTestId("settings-back").click();
  await page.goto("about:blank");
}
test("consenting phones count one game start and one abandonment without diagnostics", async ({
  page,
  browser,
}) => {
  const guest = await browser.newPage();
  const hostLog = await listen(page);
  const guestLog = await listen(guest);
  await toggle(page);
  await toggle(guest);
  await page.goto("/");
  await page.locator('[data-game="tic-tac-toe"] button.catalog__open').click();
  await page.getByText("Play on two phones").click();
  await page.getByText("Create invite").click();
  const link = await page.getByLabel("Invitation link").inputValue();
  await guest.goto(link);
  await guest.getByRole("button", { name: "Join" }).click();
  for (const p of [page, guest]) {
    await expect(p.getByText("Ready", { exact: true })).toBeVisible({ timeout: 15000 });
    await expect(p.getByTestId("diagnostics")).toHaveCount(0);
    await p.getByText("Ready", { exact: true }).click();
  }
  await expect(page.getByText("Your turn")).toBeVisible();
  await page.getByText("Leave").click();
  await expect
    .poll(() => hostLog.filter((m) => m.event === "multiplayer_session_ended").length)
    .toBe(1);
  await expect
    .poll(() => guestLog.filter((m) => m.event === "multiplayer_session_ended").length)
    .toBe(1);
  const all = [...hostLog, ...guestLog];
  for (const event of [
    "multiplayer_selected",
    "invite_created",
    "invite_opened",
    "join_attempted",
    "both_players_ready",
    "game_started",
    "game_abandoned",
  ]) {
    expect(all.filter((m) => m.event === event)).toHaveLength(1);
  }
  expect(all.filter((m) => m.event === "connection_established")).toHaveLength(2);
  expect(
    all.filter((m) => m.event === "multiplayer_session_ended").map((m) => m.properties.path),
  ).toEqual(["direct", "direct"]);
  expect(new Set(all.map((m) => m.distinct_id)).size).toBe(2);
  expect(JSON.stringify(all)).not.toMatch(/[a-f0-9]{64}|https?:|candidate|sdp|token|secret/i);
  await guest.close();
});
test("default off, redacted failure and opt-out", async ({ page }) => {
  const events = await listen(page);
  async function invalid() {
    await page.goto("about:blank");
    await page.goto("/#join=untrusted-content");
    await page.getByRole("button", { name: "Join" }).click();
    await expect(page.getByRole("alert")).toBeVisible();
    await page.getByText("Back").click();
  }
  await invalid();
  expect(events).toHaveLength(0);
  await toggle(page);
  await invalid();
  await expect.poll(() => events.length).toBe(4);
  expect(events.find((m) => m.event === "connection_failed")?.properties.failure).toBe(
    "invalid_invite",
  );
  expect(JSON.stringify(events)).not.toContain("untrusted-content");
  await toggle(page);
  await invalid();
  expect(events).toHaveLength(4);
});
