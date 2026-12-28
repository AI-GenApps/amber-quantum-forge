export async function playGrid(page, slug) {
  const click = async (target) => {
    await target.waitFor({ state: "attached" });
    await target.evaluate((button) => button.click());
  };
  if (slug === "dot-bloom") {
    for (const seat of ["p1", "p2"])
      await click(page.locator(`[data-testid^="bd-btn-${seat}-"]`).first());
    await page.locator(".bd-board image").first().waitFor();
  }
  if (slug === "fleet-hunt") {
    await page.getByTestId("fh-cover-p2").waitFor();
    await click(page.getByTestId("fh-random-p1"));
    await page.locator(".fh-sea .fh-ship image").first().waitFor();
    if (await page.getByTestId("fh-p2").locator(".fh-ship").count())
      throw Error("Concealed seat contains a ship");
  }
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
