import { expect, type Page, test } from "@playwright/test";
import { button, create, enter, tile } from "./group-helpers";

test.skip(process.env.DUO_PARTY_TEST !== "1", "Requires multi-phone rooms");
// The local Worker sometimes never answers an asset request, so read the same build from disk.
async function localAssets(...pages: Page[]) {
  for (const p of pages)
    await p.route("**/assets/*.{js,css}", (route) =>
      route.fulfill({ path: `dist${new URL(route.request().url()).pathname}` }),
    );
}
async function capture(page: Page, name: string) {
  const dir = process.env.TINT_CAPTURES;
  if (!dir) return;
  const size = page.viewportSize()!;
  await page.screenshot({ path: `${dir}/${name}.png`, animations: "disabled" });
  await page.setViewportSize({ width: 360, height: 740 });
  await page.screenshot({ path: `${dir}/${name}-360.png`, animations: "disabled" });
  await page.setViewportSize(size);
}

type Seen = { phase: string; rival: unknown; you: "p1" | "p2"; hand: number[]; sizes: never };
function tintViews(page: Page) {
  const views: Seen[] = [];
  const find = (value: unknown) => {
    if (!value || typeof value !== "object") return;
    if ("sizes" in value && "hand" in value) views.push(value as Seen);
    else for (const child of Object.values(value)) find(child);
  };
  page.on("websocket", (socket) =>
    socket.on("framereceived", ({ payload }) => {
      if (typeof payload === "string" && payload.startsWith("{")) find(JSON.parse(payload));
    }),
  );
  return views;
}

/** What the server has said about the table: a selection alone does not change it. */
const table = (page: Page) =>
  page.evaluate(() =>
    [
      document.querySelector('[data-testid^="tt-p"]')?.getAttribute("data-turn"),
      document.querySelector('[data-testid="tt-top"]')?.getAttribute("aria-label"),
      document.querySelector(".tt-pile strong")?.textContent,
      document.querySelectorAll(".tt-card").length,
      document.querySelectorAll('[data-testid="tt-next"]').length,
    ].join("/"),
  );

/** One turn on whichever phone may act: Next, a card that fits and its colour, or a draw. */
async function turn(page: Page) {
  const before = await table(page);
  const next = page.getByTestId("tt-next");
  const card = page.locator('.tt-card[aria-disabled="false"]').first();
  if (await next.isVisible()) await next.click();
  else if (await card.isVisible()) {
    const confirm = page.getByTestId("tt-color-0").or(page.getByTestId("tt-play"));
    if (!(await confirm.first().isVisible())) await card.click();
    await confirm.first().click();
  } else await page.getByTestId("tt-draw").or(page.getByTestId("tt-pass")).click();
  // Long enough for a phone to reconnect to the local Worker.
  await expect
    .poll(() => table(page), { intervals: [20, 50, 100], timeout: 20000 })
    .not.toBe(before);
}

test("two phones play Tint Twist to a result and never see each other's cards", async ({
  page: host,
  browser,
}) => {
  test.setTimeout(240000);
  const guest = await browser.newPage({ viewport: { width: 390, height: 844 } });
  await localAssets(host, guest);
  const seen = [tintViews(host), tintViews(guest)];
  await enter(host, guest, await create(host));
  await tile(host, "tint-twist").click();
  for (const p of [host, guest]) await button(p, "Ready").click({ timeout: 15000 });
  for (const p of [host, guest]) await expect(p.locator('[data-testid^="tt-p"]')).toBeVisible();
  await expect(host.locator("[data-live=true]")).toBeVisible();
  await capture(host, "start");

  const over = host.locator(".match-overlay");
  const ready = '[data-testid^="tt-p"][data-enabled="true"], [data-testid="tt-next"]:enabled';
  let played = 0;
  let summary = false;
  let reloaded = false;
  let colors = false;
  for (; played < 600; played++) {
    let active: Page | undefined;
    await expect
      .poll(
        async () => {
          if (await over.isVisible()) return true;
          for (const p of [host, guest]) if (await p.locator(ready).first().isVisible()) active = p;
          return !!active;
        },
        { intervals: [20, 50, 100], timeout: 15000 },
      )
      .toBe(true);
    if (!active) break;
    if (!summary && (await active.getByTestId("tt-next").isVisible())) {
      summary = true;
      await capture(active, "deal-end");
    }
    const any = active.locator('.tt-card[aria-label^="Any"][aria-disabled="false"]').first();
    if (!colors && (await any.isVisible())) {
      colors = true;
      await any.click();
      await capture(active, "colors");
    }
    if (!reloaded && played >= 8 && (await active.locator(".tt-hand").isVisible())) {
      reloaded = true;
      await capture(active, "play");
      const cards = await active.locator(".tt-card").count();
      await active.reload({ waitUntil: "domcontentloaded" });
      await expect(active.locator(ready).first()).toBeVisible({ timeout: 20000 });
      expect(await active.locator(".tt-card").count()).toBe(cards);
    }
    await turn(active);
    // The Worker cuts off a phone that sends more than 60 messages in 10 seconds.
    await active.waitForTimeout(170);
  }
  expect(reloaded).toBe(true);
  for (const p of [host, guest])
    await expect(p.locator(".match-overlay")).toContainText(/You win!|wins|draw/i);
  await capture(host, "result");
  await capture(guest, "result-guest");

  for (const views of seen) {
    expect(views.length).toBeGreaterThan(5);
    for (const view of views) {
      if (view.phase !== "play") continue;
      expect(view.rival).toBeNull();
      expect(view.hand.length).toBe((view.sizes as Record<string, number>)[view.you]);
    }
  }
  await guest.close();
});

test.describe("on a Spanish phone", () => {
  test.use({ locale: "es-ES", viewport: { width: 390, height: 844 } });
  test("one phone plays Tint Twist in Spanish without widening the page", async ({ page }) => {
    await localAssets(page);
    await page.goto("/games/tint-twist/play/bot");
    await expect(page.getByTestId("tt-p1")).toBeVisible({ timeout: 15000 });
    await expect(page.getByTestId("match")).toHaveAttribute("data-phase", "playing", {
      timeout: 12000,
    });
    const mine = page.locator('[data-testid="tt-p1"][data-enabled="true"]');
    for (let i = 0; i < 4; i++) {
      await expect(mine).toBeVisible({ timeout: 20000 });
      await turn(page);
    }
    await expect(mine).toBeVisible({ timeout: 20000 });
    await expect
      .poll(() => page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth))
      .toBeLessThanOrEqual(0);
    await capture(page, "play-es");
  });
});
