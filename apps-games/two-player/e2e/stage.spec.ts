import { expect, test } from "@playwright/test";
import { pairGames, tables } from "@repo/duo-protocol/games";
import { manifest } from "@repo/duo-protocol/party";
import type { StageGame } from "../../two-player-shared/src/online/stage";

declare global {
  interface Window {
    drawStage: (slug: StageGame, n: number, other?: boolean) => Promise<boolean>;
  }
}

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
        if (slug === "hoops-duel")
          await expect(page.getByText("Your baskets", { exact: true })).toBeVisible();
        if (slug === "card-chase")
          await expect(page.getByText("Your base", { exact: true })).toBeVisible();
        if (
          [
            "pool-8",
            "tank-duel",
            "cop-and-robber",
            "brick-rally",
            "pinball-duel",
            "ice-waddle",
            "spinner-bowl",
            "rag-kick",
            "mini-soccer",
            "hoops-duel",
            "circuit-cars",
            "bumper-arena",
            "blade-toss",
            "fish-dash",
            "stampede",
            "mancala",
            "cash-grab",
            "flick-soccer",
            "splat-race",
            "spike-grid",
            "car-clash",
            "table-tennis",
            "star-catcher",
            "beach-ball",
            "crown-chase",
            "cheese-dash",
            "wheelie",
          ].includes(slug)
        ) {
          await expect(page.locator(".online-board svg[aria-label]").first()).toHaveAccessibleName(
            /seen by you|from your side|Your bike|Your lane/,
          );
        }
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
    await page.evaluate(() => window.drawStage("cannon-duel", 2, true));
    await expect(page.locator(".cd-stop")).toBeDisabled();
    await expect(page.locator(".cd-stop__hint")).toHaveCount(0);
    await page.setViewportSize({ width: 844, height: 390 });
    await page.evaluate(() => window.drawStage("castle-smash", 1));
    const stage = await page.locator(".cs__stage").boundingBox();
    const hint = await page.getByTestId("castle-label-p1").boundingBox();
    if (!stage || !hint) throw Error("Missing Castle Smash stage or hint");
    expect(stage.y + stage.height).toBeLessThanOrEqual(hint.y);
    expect(errors).toEqual([]);
  });
}
