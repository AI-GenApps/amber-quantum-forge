import { expect, freshUid, launch, layoutProblems, openHome, startClassic, test } from "./helpers";

test("the chain record leaves the next landing square available", async ({ browser }, info) => {
  const player = await launch(browser, info, { uid: freshUid("record") });
  const { page } = player;
  await openHome(player);
  await page.evaluate(() => {
    Math.random = () => 5 / 0x1_0000_0000;
  });
  await startClassic(player);
  const well = page.locator(".df-board");
  const middle = page.locator('.df-column[data-column="2"]');
  await middle.hover();
  await expect(page.locator(".df-ghost")).toBeVisible();
  const bounds = await well.boundingBox();
  let moves = 0;
  for (const key of "243521344534322453331123532345145343241") {
    await page.keyboard.press(key);
    moves++;
    await expect(page.getByTestId("moves")).toHaveText(String(moves));
  }
  await expect(page.locator('.df-chain[data-record="true"]')).toContainText("×4");
  await expect(page.getByTestId("score")).toHaveText("563");
  await expect(page.getByTestId("preview-hint")).toHaveText("Lands on row 7");
  await expect(page.locator(".df-ghost")).toBeVisible();
  expect(await well.boundingBox()).toEqual(bounds);
  expect(await layoutProblems(page)).toEqual([]);
  const overlaps = await page.locator(".df-chain").evaluate((badge) => {
    const box = badge.getBoundingClientRect();
    return [...document.querySelectorAll(".df-board, .df-queue, .df-undo, .df-hint")].some((el) => {
      const area = el.getBoundingClientRect();
      return (
        area.left < box.right &&
        area.right > box.left &&
        area.top < box.bottom &&
        area.bottom > box.top
      );
    });
  });
  expect(overlaps).toBe(false);
  await middle.click();
  await expect(page.getByTestId("moves")).toHaveText("40");
  await expect(middle).toHaveAttribute("data-overflow", "true");
  await expect(page.getByTestId("preview-hint")).toContainText("Overflow");
  await expect(page.locator(".df-chain")).toHaveAttribute("data-active", "false");
  expect(await well.boundingBox()).toEqual(bounds);
});
