import { expect, type Page, test } from "@playwright/test";
import { evidence, seedProfile } from "./helpers";

const VIEWPORTS = [
  { tag: "360x640", width: 360, height: 640 },
  { tag: "390x844", width: 390, height: 844 },
  { tag: "768x1024", width: 768, height: 1024 },
  { tag: "1440x900", width: 1440, height: 900 },
] as const;

const GAMES = [
  { name: "klondike", variant: "klondike", picks: { draw: "3" } },
  { name: "spider", variant: "spider", picks: { suits: "2" } },
  { name: "freecell", variant: "freecell", picks: {} },
] as const;

const noOverflow = async (page: Page): Promise<void> => {
  const overflow = await page.evaluate(() => ({
    scroll: document.documentElement.scrollWidth,
    inner: window.innerWidth,
    body: document.body.scrollWidth,
  }));
  expect(overflow.scroll).toBeLessThanOrEqual(overflow.inner);
  expect(overflow.body).toBeLessThanOrEqual(overflow.inner);
};

const smallTargets = async (page: Page): Promise<string[]> =>
  page.evaluate(() => {
    const found: string[] = [];
    for (const el of document.querySelectorAll<HTMLElement>(
      "button, [role=button], [role=radio], [role=switch], [role=tab], a[href], input",
    )) {
      const rect = el.getBoundingClientRect();
      if (rect.width === 0 || rect.height === 0) continue;
      if (rect.width < 44 || rect.height < 44) {
        found.push(
          `${el.tagName} "${(el.textContent ?? "").trim().slice(0, 24)}" ${Math.round(rect.width)}x${Math.round(rect.height)}`,
        );
      }
    }
    return found;
  });

for (const viewport of VIEWPORTS) {
  test.describe(`layout at ${viewport.tag}`, () => {
    test.use({ viewport: { width: viewport.width, height: viewport.height } });

    test("home, picker and secondary screens fit without sideways scrolling", async ({ page }) => {
      await seedProfile(page);
      await page.goto("/");
      await noOverflow(page);
      expect(await smallTargets(page)).toEqual([]);
      await page.screenshot({ path: evidence(`layout-home-${viewport.tag}.png`) });
      for (const [testId, name] of [["daily-card", "daily"]] as const) {
        await page.getByTestId(testId).click();
        await noOverflow(page);
        expect(await smallTargets(page)).toEqual([]);
        await page.screenshot({ path: evidence(`layout-${name}-${viewport.tag}.png`) });
        await page.getByTestId("back").click();
      }
    });

    for (const game of GAMES) {
      test(`${game.name} table fits and keeps controls usable`, async ({ page }) => {
        await seedProfile(page);
        await page.goto("/");
        await page.getByTestId(`tile-${game.variant}`).click();
        for (const [group, value] of Object.entries(game.picks)) {
          await page.locator(`[data-name=${group}] [data-value="${value}"]`).click();
        }
        await page.getByRole("button", { name: "Play", exact: true }).click();
        const table = page.getByTestId("table");
        await expect(table).toBeVisible();
        await noOverflow(page);
        expect(await smallTargets(page)).toEqual([]);

        const bounds = await page.evaluate(() => {
          const box = document.querySelector("[data-testid=table]")?.getBoundingClientRect();
          const cards = Array.from(document.querySelectorAll<HTMLElement>("[data-card]"));
          const rects = cards.map((c) => c.getBoundingClientRect());
          const widest = Math.max(...rects.map((r) => r.width));
          const outside = rects.filter(
            (r) =>
              !box ||
              r.left < box.left - 1 ||
              r.right > box.right + 1 ||
              r.top < box.top - 1 ||
              r.bottom > box.bottom + 1,
          ).length;
          return { count: cards.length, outside, widest, table: box ? box.width : 0 };
        });
        expect(bounds.outside, "cards outside the table").toBe(0);
        expect(bounds.widest).toBeGreaterThanOrEqual(
          game.variant === "spider" && viewport.width < 768 ? 32 : 36,
        );
        if (viewport.width >= 1280) {
          // Desktop uses the width: the table is wider than a phone column and cards grow.
          expect(bounds.table).toBeGreaterThan(700);
          expect(bounds.widest).toBeGreaterThan(70);
        }
        await page.screenshot({ path: evidence(`layout-${game.name}-${viewport.tag}.png`) });
      });
    }
  });
}
