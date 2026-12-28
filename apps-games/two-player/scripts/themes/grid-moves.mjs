export async function playGrid(page, slug) {
  const click = async (target) => {
    await target.waitFor({ state: "attached" });
    await target.evaluate((button) => button.click());
  };
  if (slug === "super-tic-tac-toe") {
    for (const move of ["p1-4-0", "p2-0-4", "p1-4-4", "p2-4-8"])
      await click(page.getByTestId("sttt-cell-" + move));
    await page.locator(".sttt-mark--p2 image").first().waitFor();
  }
  if (slug === "four-in-a-row") {
    for (const move of ["p1-3", "p2-2", "p1-2", "p2-3", "p1-1", "p2-4"])
      await click(page.locator('[data-testid="fiar-col-' + move + '"]:enabled'));
    await page.locator(".fiar-board [data-seat] image").first().waitFor();
  }
  if (slug === "dots-and-boxes") {
    for (const move of ["p1-0", "p2-5", "p1-30", "p2-31"])
      await click(page.getByTestId("dab-pick-" + move));
    await page.locator(".dab-board image").first().waitFor();
  }
  if (slug === "bubble-nim") {
    await click(page.locator('button[aria-label="Press row 3, bubble 4"]').first());
    await page.locator(".bn-sheet [data-pressed=true]").first().waitFor();
  }
  if (slug === "mancala" || slug === "reversi")
    await page
      .locator(slug === "mancala" ? ".mancala-pebble image" : ".rev-face image")
      .first()
      .waitFor();
}
