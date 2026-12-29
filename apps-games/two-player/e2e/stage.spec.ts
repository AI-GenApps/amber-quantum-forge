import { expect, test } from "@playwright/test";
import { pairGames, tables } from "@repo/duo-protocol/games";
import { manifest } from "@repo/duo-protocol/party";

for (const [width, height] of [
  [320, 568],
  [390, 844],
] as const) {
  test(`room play surfaces at ${width}×${height}`, async ({ page }) => {
    test.setTimeout(120000);
    await page.setViewportSize({ width, height });
    const errors: string[] = [];
    page.on("pageerror", (error) => errors.push(error.message));
    await page.route("**/stage-test", (r) =>
      r.fulfill({
        contentType: "text/html",
        body: '<!doctype html><body><script type="module" src="/e2e/stage-fixture.tsx"></script></body>',
      }),
    );
    await page.goto("/stage-test");
    await page.waitForFunction(() => typeof window.drawStage === "function");
    for (const slug of [...pairGames, ...tables, manifest.game]) {
      for (const n of [1, 2]) {
        const visible = await page.evaluate(({ slug, n }) => window.drawStage(slug, n), {
          slug,
          n,
        });
        expect.soft(visible, `${slug} p${n}`).toBe(true);
      }
    }
    await page.addStyleTag({
      content:
        ":root{--duo-inset-left:19px;--duo-inset-right:7px;--duo-inset-top:8px;--duo-inset-bottom:12px}",
    });
    await page.evaluate(() => window.drawStage("chess", 2));
    const box = { x: 19, y: 54, width: width - 26, height: height - 112 };
    for (const selector of [".online-board", ".duo-zone", ".duo-face--online"]) {
      expect(await page.locator(selector).boundingBox()).toEqual(box);
    }
    await expect(page.locator(".duo-face--online")).toHaveCSS("transform", "none");
    expect(errors).toEqual([]);
  });
}
