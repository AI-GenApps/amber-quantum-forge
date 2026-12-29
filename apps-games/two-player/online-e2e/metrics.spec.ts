import { expect, type Page, test } from "@playwright/test";
import { type Metric, metric } from "@repo/duo-protocol/metrics";

const userAgent =
  "Mozilla/5.0 (Linux; Android 14) AppleWebKit/537.36 Chrome/130.0.0.0 Mobile Safari/537.36";
test.use({ userAgent });
async function listen(page: Page) {
  const events: Metric[] = [];
  await page.addInitScript(() =>
    Object.defineProperties(navigator, {
      webdriver: { value: false },
      userAgentData: { value: undefined },
    }),
  );

  await page.route(/https:\/\/.*posthog\.com\//, async (route) => {
    const req = route.request();

    await route.fulfill({
      status: 200,
      body: "1",
      headers: { "Access-Control-Allow-Origin": "*" },
    });
    expect(req.headers().referer).toBeUndefined();
    expect(req.headers().cookie).toBeUndefined();
    expect(req.url()).toBe("https://us.i.posthog.com/e/");
    const body = req.postDataJSON();
    expect(Object.keys(body).sort()).toEqual(["api_key", "batch", "sent_at"]);
    expect(body.api_key).toMatch(/^phc_[a-zA-Z0-9]+$/);
    expect(new Date(body.sent_at).toISOString()).toBe(body.sent_at);
    expect(body.batch).toHaveLength(1);
    expect(Object.keys(body.batch[0]).sort()).toEqual(["event", "properties", "uuid"]);
    const { event, properties, uuid } = body.batch[0];
    expect(uuid).toMatch(/^[a-f0-9-]{36}$/);
    const { token, distinct_id, environment, $geoip_disable, $process_person_profile, ...rest } =
      properties;
    expect(token).toBe(body.api_key);
    expect(environment).toBe(process.env.DUO_TEST_ENV ?? "staging");
    expect($geoip_disable).toBe(true);
    expect($process_person_profile).toBe(false);
    events.push(metric.parse({ event, distinct_id, properties: rest }));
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
  const guest = await browser.newPage({ userAgent });
  const hostLog = await listen(page);
  const guestLog = await listen(guest);
  await toggle(page);
  await toggle(guest);
  await page.goto("/");
  await page.locator('[data-game="tic-tac-toe"] button.catalog__open').click();
  await page.getByText("Play with friends").click();
  await page.getByText("Create invite").click();
  const link = await page.getByLabel("Invitation link").inputValue();
  await guest.goto(link);
  await guest.getByRole("button", { name: "Ask to join" }).click();
  await page.getByRole("button", { name: "Approve", exact: true }).click({ timeout: 15000 });
  await page.getByRole("button", { name: /^Play Tic Tac Toe · 2 players$/ }).click();
  for (const p of [page, guest]) {
    await expect(p.getByText("Ready", { exact: true })).toBeVisible({ timeout: 15000 });
    await expect(p.getByTestId("diagnostics")).toHaveCount(0);
    await p.getByText("Ready", { exact: true }).click();
  }
  await expect(page.getByText("Your turn")).toBeVisible();
  page.once("dialog", (dialog) => dialog.accept());
  await page.getByRole("button", { name: "Game menu" }).click();
  await page.getByText("Close room").click();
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
    "room_created",
    "room_joined",
    "room_player_count_changed",
    "game_selected",
    "room_session_ended",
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
  await expect.poll(() => events.length).toBe(5);
  expect(events.find((m) => m.event === "connection_failed")?.properties.failure).toBe(
    "invalid_invite",
  );
  expect(JSON.stringify(events)).not.toContain("untrusted-content");
  await toggle(page);
  await invalid();
  expect(events).toHaveLength(5);
});
