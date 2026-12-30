import { expect, test } from "@playwright/test";
import { button, create, enter, tile } from "./group-helpers";

test.use({ hasTouch: true, viewport: { width: 320, height: 568 } });

for (const slug of ["critter-stack", "wobble-stack", "animal-quiz", "dot-bloom", "flip-wrestle"]) {
  test(`${slug} keeps the room board readable from either side`, async ({
    page: host,
    browser,
  }) => {
    const guest = await browser.newPage({ hasTouch: true, viewport: host.viewportSize() });
    await enter(host, guest, await create(host));
    await tile(host, slug).tap();
    for (const p of [host, guest]) await button(p, "Ready").tap();
    for (const p of [host, guest])
      await expect(p.locator('.online-board[data-phase="playing"]')).toBeVisible({
        timeout: 15000,
      });
    if (slug === "animal-quiz") {
      for (const p of [host, guest]) await expect(p.locator("[data-live=true]")).toBeVisible();
      for (const [p, name] of [
        [host, "Wolf"],
        [guest, "Bear"],
      ] as const) {
        await expect(p.locator(".aq")).toHaveAttribute("data-enabled", "true");
        const card = await p.locator(`.aq-card[data-animal="${name}" i]`).boundingBox();
        if (!card) throw Error(name);
        await p.touchscreen.tap(card.x + card.width / 2, card.y + card.height / 2);
        await button(p, `Confirm ${name}`).tap();
      }
      for (const p of [host, guest]) {
        await button(p, "Ask").tap();
        await p.getByText("Is it a mammal?").tap();
        for (const selector of [
          ".aq__badge",
          ".aq-answer__word",
          ".aq-answer__q",
          ".aq-answer__left",
        ]) {
          const el = p.locator(selector);
          await expect(el).toBeVisible();
          await expect(el).toHaveCSS(
            "color",
            selector.endsWith("left") ? "rgb(200, 203, 228)" : "rgb(244, 241, 250)",
          );
        }
        await button(p, "Done").tap();
      }
    } else if (slug === "dot-bloom") {
      for (const [p, own, rival] of [
        [host, "p1", "p2"],
        [guest, "p2", "p1"],
      ] as const) {
        await expect(p.locator(".bd")).toHaveAttribute("data-enabled", "true");
        const cell = p.locator(`[data-owner="${own}"][data-dots]`).first();
        const mine = await cell.boundingBox();
        const theirs = await p.locator(`[data-owner="${rival}"][data-dots]`).first().boundingBox();
        if (!mine || !theirs) throw Error("Missing seed");
        expect(mine.y).toBeGreaterThan(theirs.y);
        await expect(p.getByText("Your turn", { exact: true })).toBeVisible();
        const dots = Number(await cell.getAttribute("data-dots"));
        await p.touchscreen.tap(mine.x + mine.width / 2, mine.y + mine.height / 2);
        await expect(cell).toHaveAttribute("data-dots", String(dots + 1));
      }
    } else if (slug === "flip-wrestle") {
      for (const p of [host, guest])
        await expect(p.locator(".fw__svg")).toHaveAccessibleName(/^Mat seen by you:/);
    } else {
      for (const [active, other] of [
        [host, guest],
        [guest, host],
      ] as const) {
        await expect(button(active, "Drop the piece")).toBeEnabled();
        await expect(button(other, "Drop the piece")).toBeDisabled();
        await expect(other.locator(".stack__dim")).toHaveCount(0);
        await button(active, "Drop the piece").tap();
      }
    }
    await guest.close();
  });
}
