import { expect, type Page, test } from "@playwright/test";
import { canAutoComplete, klondikeOptions, newGame, winnableDeal } from "@web-games/solitaire-core";
import { certifiedSolution } from "@web-games/solitaire-core/certified";
import {
  advance,
  centreOf,
  drag,
  evidence,
  gripOf,
  movingCardId,
  seedProfile,
  targetSlot,
} from "./helpers";

const OPTIONS = klondikeOptions(1);

/** A fixed certified deal, so every run plays the same moves. */
const SEED = winnableDeal(OPTIONS, 0)?.seed ?? 1;

const openWinnable = async (page: Page): Promise<number> => {
  await seedProfile(page);
  await page.goto("/");
  await page.getByTestId("tile-klondike").click();
  await page.locator('[data-name=draw] [data-value="1"]').click();
  await page.getByTestId("deal-number").fill(String(SEED));
  await page.getByRole("button", { name: "Play", exact: true }).click();
  await expect(page.getByTestId("table")).toBeVisible();
  const text = (await page.getByTestId("deal-seed").textContent()) ?? "";
  return Number(text.replace(/\D/g, ""));
};

test.describe("input methods at 390x844", () => {
  test.use({ viewport: { width: 390, height: 844 } });

  test("double tap sends a card to its foundation", async ({ page }) => {
    const seed = await openWinnable(page);
    const moves = certifiedSolution({ options: OPTIONS, seed }) ?? [];
    let state = newGame({ options: OPTIONS, seed });
    let tested = false;
    for (const m of moves) {
      const id = movingCardId(state, m);
      if (!tested && m.kind === "tf" && id !== null) {
        const at = await gripOf(page, `[data-card="${id}"]`);
        await page.mouse.dblclick(at.x, at.y);
        tested = true;
      } else if (m.kind === "draw" || m.kind === "recycle") {
        const stock = await centreOf(page, "[data-slot=stock]");
        await page.mouse.click(stock.x, stock.y);
      } else {
        const from = await gripOf(page, `[data-card="${id}"]`);
        const to = await centreOf(page, `[data-slot=${targetSlot(state, m)}]`);
        await drag(page, from, to);
      }
      state = advance(state, m);
      await expect(page.getByTestId("moves")).toHaveText(String(state.moves));
      if (tested) break;
    }
    expect(tested, "the certificate contains a tableau-to-foundation move").toBe(true);
  });

  test("a tap on a column moves the card to the only place it can go", async ({ page }) => {
    const seed = await openWinnable(page);
    const moves = certifiedSolution({ options: OPTIONS, seed }) ?? [];
    let state = newGame({ options: OPTIONS, seed });
    let tapped = false;
    for (const m of moves) {
      const id = movingCardId(state, m);
      if (!tapped && m.kind === "wt") {
        const at = await gripOf(page, `[data-card="${id}"]`);
        await page.mouse.click(at.x, at.y);
        tapped = true;
        // Tap-to-move may choose another legal place, so only assert that a move happened.
        await expect(page.getByTestId("moves")).not.toHaveText(String(state.moves));
        break;
      }
      if (m.kind === "draw" || m.kind === "recycle") {
        const stock = await centreOf(page, "[data-slot=stock]");
        await page.mouse.click(stock.x, stock.y);
      } else {
        const from = await gripOf(page, `[data-card="${id}"]`);
        const to = await centreOf(page, `[data-slot=${targetSlot(state, m)}]`);
        await drag(page, from, to);
      }
      state = advance(state, m);
      await expect(page.getByTestId("moves")).toHaveText(String(state.moves));
    }
    expect(tapped, "the certificate contains a waste-to-tableau move").toBe(true);
  });

  test("keyboard: draw, undo, redo and hint", async ({ page }) => {
    await openWinnable(page);
    await page.getByTestId("table").focus();
    await page.keyboard.press("Enter");
    await expect(page.getByTestId("moves")).toHaveText("1");
    await page.keyboard.press("u");
    await expect(page.getByTestId("moves")).toHaveText("0");
    await page.keyboard.press("r");
    await expect(page.getByTestId("moves")).toHaveText("1");
    await page.keyboard.press("h");
    await expect(page.locator(".hint-text:visible")).not.toHaveText("");
    await expect(page.getByTestId("cursor")).toBeVisible();
  });

  test("buttons: undo, redo and hint", async ({ page }) => {
    await openWinnable(page);
    const stock = await centreOf(page, "[data-slot=stock]");
    await page.mouse.click(stock.x, stock.y);
    await expect(page.getByTestId("moves")).toHaveText("1");
    await page.locator("[data-testid=control-undo]:visible").click();
    await expect(page.getByTestId("moves")).toHaveText("0");
    await page.locator("[data-testid=control-redo]:visible").click();
    await expect(page.getByTestId("moves")).toHaveText("1");
    await page.locator("[data-testid=control-hint]:visible").click();
    await expect(page.locator(".hint-text:visible")).not.toHaveText("");
  });

  test("auto-complete finishes the deal once every card is face up", async ({ page }) => {
    test.setTimeout(240_000);
    const seed = await openWinnable(page);
    const moves = certifiedSolution({ options: OPTIONS, seed }) ?? [];
    let state = newGame({ options: OPTIONS, seed });
    for (const m of moves) {
      if (canAutoComplete(state)) break;
      if (m.kind === "draw" || m.kind === "recycle") {
        const stock = await centreOf(page, "[data-slot=stock]");
        await page.mouse.click(stock.x, stock.y);
      } else {
        const id = movingCardId(state, m);
        const from = await gripOf(page, `[data-card="${id}"]`);
        const to = await centreOf(page, `[data-slot=${targetSlot(state, m)}]`);
        await drag(page, from, to);
      }
      state = advance(state, m);
      await expect(page.getByTestId("moves")).toHaveText(String(state.moves));
    }
    expect(canAutoComplete(state)).toBe(true);
    await page.screenshot({ path: evidence("klondike-d1-390-before-auto-complete.png") });
    await page.locator("[data-testid=control-auto]:visible").click();
    await expect(page.getByTestId("win-moves")).toBeVisible({ timeout: 60_000 });
  });

  test("an unfinished game resumes after a reload", async ({ page }) => {
    await openWinnable(page);
    const seedText = await page.getByTestId("deal-seed").textContent();
    const stock = await centreOf(page, "[data-slot=stock]");
    await page.mouse.click(stock.x, stock.y);
    await expect(page.getByTestId("moves")).toHaveText("1");
    await page.waitForTimeout(400);
    await page.reload();
    await page.getByRole("button", { name: "Continue", exact: true }).click();
    await expect(page.getByTestId("moves")).toHaveText("1");
    await expect(page.getByTestId("deal-seed")).toHaveText(seedText ?? "");
  });
});
