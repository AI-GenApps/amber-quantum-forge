import { expect, test } from "@playwright/test";
import type { StageGame } from "../../two-player-shared/src/online/stage";

declare global {
  interface Window {
    drawStage: (slug: StageGame, n: number, other?: boolean) => Promise<boolean>;
  }
}

test.beforeEach(async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 568 });
  await page.route("**/stage-test", (r) =>
    r.fulfill({
      contentType: "text/html",
      body: '<!doctype html><body><script type="module" src="/e2e/stage-fixture.tsx"></script></body>',
    }),
  );
  await page.goto("/stage-test");
  await page.waitForFunction(() => typeof window.drawStage === "function");
});

test("Shut the Box keeps the rival name, tiles and total inside the narrow board", async ({
  page,
}) => {
  await page.evaluate(() => window.drawStage("shut-the-box", 1));
  await page.evaluate(async () => {
    document.documentElement.dataset.duoTheme = "byte";
    await document.fonts.ready;
  });
  const rail = page.locator(".sb-mini");
  const bounds = await rail.boundingBox();
  if (!bounds) throw Error("Missing rival rail");
  expect(bounds.x).toBeGreaterThanOrEqual(0);
  expect(bounds.x + bounds.width).toBeLessThanOrEqual(320);
  await expect(rail.locator(".sb-mini__tile")).toHaveCount(12);
});

test("Rocket Barrage keeps the labels clear of both launcher rails", async ({ page }) => {
  for (const width of [320, 390]) {
    await page.setViewportSize({ width, height: width === 320 ? 568 : 844 });
    await page.evaluate(() => window.drawStage("rocket-barrage", 1));
    const board = await page.locator(".rb-sky").boundingBox();
    const labels = await page
      .locator(".rb-side > div")
      .evaluateAll((els) => els.map((e) => e.getBoundingClientRect().toJSON()));
    if (!board) throw Error("Missing launch field");
    expect(labels).toHaveLength(2);
    expect(labels[0].bottom).toBeLessThanOrEqual(board.y);
    expect(labels[1].top).toBeGreaterThanOrEqual(board.y + board.height);
  }
});

test("room feedback uses the theme text colour even for wins and warnings", async ({ page }) => {
  for (const [game, className] of [
    ["crab-volley", "cv__caption--good"],
    ["car-clash", "cc__caption--warn"],
    ["crown-chase", "crown__label--warn"],
  ] as const) {
    await page.evaluate((slug) => window.drawStage(slug, 1), game);
    const label = page.locator(".duo-hud--hint, .cc__caption").first();
    const [actual, expected] = await label.evaluate((node, tone) => {
      node.classList.add(tone);
      const color = getComputedStyle(node).color;
      node.style.color = "var(--duo-paper)";
      return [color, getComputedStyle(node).color];
    }, className);
    expect.soft(actual, game).toBe(expected);
  }
});
