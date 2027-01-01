import { join } from "node:path";
import { expect, test } from "@playwright/test";
import { ENTRIES } from "../../two-player-shared/src/catalog/entries";
import { ARCHETYPES, kindText } from "../../two-player-shared/src/catalog/types";

test.use({ viewport: { width: 390, height: 844 }, hasTouch: true });

// Expected counts come from the catalog itself, so every batch that adds games keeps this test true.
const lastBatch = Math.max(...ENTRIES.map((entry) => entry.batch));

test("the app boots to a home that lists every registered game under its archetype tab", async ({
  page,
}) => {
  await page.goto("/");
  await expect(page.getByTestId("brand")).toHaveText("Thumbfoolery");
  await expect(page.getByRole("tab")).toHaveCount(ARCHETYPES.length + 1);
  await expect(page.getByRole("tab", { name: "All", exact: true })).toHaveAttribute(
    "aria-selected",
    "true",
  );
  const cards = page.locator("[data-testid='catalog'] [data-game]");
  await expect(cards).toHaveCount(ENTRIES.length);
  for (const archetype of ARCHETYPES) {
    await page.getByRole("tab", { name: kindText[archetype.id], exact: true }).click();
    const count = ENTRIES.filter((entry) => entry.archetype === archetype.id).length;
    if (count === 0) {
      await expect(page.getByTestId("catalog-empty")).toBeVisible();
    } else {
      await expect(cards).toHaveCount(count);
    }
  }
  await page.getByRole("tab", { name: "All", exact: true }).click();
  // Evidence runs set E2E_SHOT_DIR to a committed folder; normal runs write nothing.
  const dir = process.env.E2E_SHOT_DIR;
  if (dir) {
    await page.screenshot({
      path: join(dir, `home-batch-${String(lastBatch).padStart(2, "0")}.png`),
    });
  }
});
