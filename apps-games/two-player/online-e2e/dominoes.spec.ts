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
  const dir = process.env.DOMINOES_CAPTURES;
  if (!dir) return;
  const size = page.viewportSize()!;
  await page.screenshot({ path: `${dir}/${name}.png`, animations: "disabled" });
  await page.setViewportSize({ width: 360, height: 740 });
  await page.screenshot({ path: `${dir}/${name}-360.png`, animations: "disabled" });
  await page.setViewportSize(size);
}

type Seen = { phase: string; rival: unknown; you: "p1" | "p2"; hand: number[]; sizes: never };
function dominoViews(page: Page) {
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

/** One turn on whichever phone may act, playing the first tile that fits. */
async function turn(page: Page) {
  const seat = page.locator('[data-testid^="dom-p"][data-enabled="true"]');
  const next = page.getByTestId("dom-next");
  if (await next.isVisible()) return next.click();
  const stuck = page.getByTestId("dom-draw").or(page.getByTestId("dom-pass"));
  if (await stuck.isVisible()) return stuck.click();
  await seat.locator('.dom-tile[data-dim="false"]').first().click();
  await page.getByTestId("dom-play").or(page.getByTestId("dom-left")).click();
}

test("two phones play dominoes to a result and never see each other's tiles", async ({
  page: host,
  browser,
}) => {
  test.setTimeout(240000);
  const guest = await browser.newPage({ viewport: { width: 390, height: 844 } });
  await localAssets(host, guest);
  const seen = [dominoViews(host), dominoViews(guest)];
  await enter(host, guest, await create(host));
  await tile(host, "dominoes").click();
  for (const p of [host, guest]) await button(p, "Ready").click({ timeout: 15000 });
  for (const p of [host, guest]) await expect(p.locator('[data-testid^="dom-p"]')).toBeVisible();
  await expect(host.locator("[data-live=true]")).toBeVisible();
  await capture(host, "start");

  const over = host.locator(".match-overlay");
  const ready = '[data-testid^="dom-p"][data-enabled="true"], [data-testid="dom-next"]:enabled';
  let played = 0;
  // A deal can reach the target on its own, so the deal-end screen is only captured if seen.
  let summary = false;
  let reloaded = false;
  for (; played < 400; played++) {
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
    if (!summary && (await active.getByTestId("dom-next").isVisible())) {
      summary = true;
      await capture(active, "deal-end");
    }
    const links = await active.locator('[data-testid="dom-chain"] > g').count();
    if (!reloaded && links >= 6) {
      reloaded = true;
      const fitting = active.locator('.dom-tile[data-dim="false"]').first();
      if (await fitting.isVisible()) await fitting.click();
      await capture(active, "play");
      const hand = await active.locator(".dom-hand").innerHTML();
      await active.reload({ waitUntil: "domcontentloaded" });
      await expect(active.locator(ready).first()).toBeVisible({ timeout: 20000 });
      expect(await active.locator(".dom-hand .dom-tile").count()).toBe(
        hand.split("dom-tile-").length - 1,
      );
    }
    const before = await active.locator(".stage, body").first().innerHTML();
    await turn(active);
    await expect
      .poll(() => active!.locator(".stage, body").first().innerHTML(), {
        intervals: [20, 50, 100],
      })
      .not.toBe(before);
  }
  expect(reloaded).toBe(true);
  for (const p of [host, guest])
    await expect(p.locator(".match-overlay")).toContainText(/You win!|wins|draw/i);
  await capture(host, "result");
  test.info().annotations.push({ type: "moves", description: String(played) });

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
  test("one phone plays dominoes in Spanish without widening the page", async ({ page }) => {
    await localAssets(page);
    await page.goto("/games/dominoes/play/bot");
    await expect(page.getByTestId("dom-p1")).toBeVisible({ timeout: 15000 });
    await expect(page.getByTestId("match")).toHaveAttribute("data-phase", "playing", {
      timeout: 12000,
    });
    for (let i = 0; i < 4; i++) {
      await expect(page.locator('[data-testid="dom-p1"][data-enabled="true"]')).toBeVisible({
        timeout: 20000,
      });
      await turn(page);
    }
    await expect(page.locator('[data-testid="dom-p1"][data-enabled="true"]')).toBeVisible({
      timeout: 20000,
    });
    await expect
      .poll(() => page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth))
      .toBeLessThanOrEqual(0);
    await capture(page, "play-es");
  });
});
