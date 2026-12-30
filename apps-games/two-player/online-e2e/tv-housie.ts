import { expect, test } from "@playwright/test";
import { button, create, enter, tile } from "./group-helpers";
import { capture, connect } from "./tv-capture";
import { inspectLooks, selectLook, tvSizes } from "./tv-layout";

test("Housie opens only a five-player room from home", async ({ page }) => {
  await page.goto("/");
  await tile(page, "housie").click();
  await expect(page.getByTestId("start")).toHaveCount(0);
  await button(page, "Create room · 2–5 players").click();
  await expect(button(page, "Create invite")).toBeVisible();
});
test("Housie with five private tickets and TV, reload, claims and result", async ({
  page,
  browser,
}) => {
  test.setTimeout(150000);
  const tv = await browser.newPage();
  const phones = [
    page,
    ...(await Promise.all(
      Array.from({ length: 4 }, () => browser.newPage({ viewport: { width: 390, height: 844 } })),
    )),
  ];
  const themed = process.env.THEME_ROOMS === "1";
  if (themed) await Promise.all(phones.map(selectLook));
  const link = await create(page);
  for (const p of phones.slice(1)) await enter(page, p, link);
  await connect(tv, page);
  await tile(page, "housie").click();
  for (const p of phones) await button(p, "Ready").click({ timeout: 15000 });
  const prizes = page.locator(".hs-prizes button");
  await expect(prizes.first()).toBeEnabled({ timeout: 15000 });
  await prizes.last().click();
  await expect(page.getByRole("status").filter({ hasText: "needs more calls" })).toBeVisible();
  await expect(tv.locator(".hs-board b")).toHaveCount(90);
  await expect(tv.locator(".tv-standing")).toHaveCount(5);
  await Promise.all(phones.map((p) => expect(p.locator(".hs-ticket button")).toHaveCount(15)));
  const tickets = await Promise.all(
    phones.map((p) => p.locator(".hs-ticket button").allTextContents()),
  );
  expect(tickets.every((t) => t.length === 15)).toBe(true);
  expect(new Set(tickets.map((t) => t.join())).size).toBe(5);
  const first = page.locator(".hs-ticket [data-called=true]").first();
  await expect(first).toBeVisible({ timeout: 30000 });
  expect(
    await first.evaluate((el) => {
      const style = getComputedStyle(el);
      return style.boxShadow.includes(style.color);
    }),
  ).toBe(true);
  await first.click({ timeout: 30000 });
  const marked = await page.locator(".hs-ticket [aria-pressed=true]").innerText();
  await page.reload();
  await expect(page.locator(".hs-ticket [aria-pressed=true]")).toHaveText(marked, {
    timeout: 15000,
  });
  await expect(prizes.first()).toHaveAttribute("data-ready", "true", { timeout: 55000 });
  if (themed) {
    await inspectLooks(phones, "housie");
    for (const phone of phones) {
      await phone.setViewportSize({ width: 360, height: 740 });
      await capture(
        phone,
        "housie-" + (await phone.locator("html").getAttribute("data-duo-theme")) + "-360",
      );
    }
  }
  await page.setViewportSize({ width: 320, height: 568 });
  await capture(page, "phone-housie-320");
  await page.setViewportSize({ width: 390, height: 844 });
  for (const cell of await page.locator(".hs-ticket button").all())
    if ((await cell.getAttribute("data-called")) === "true") await cell.click();
  await capture(page, "phone-housie-playing");
  await tvSizes(tv, "housie-playing");
  expect(
    await tv.locator(".tv-standing,.hs-awards>div").evaluateAll((els) =>
      els.every((el) => {
        const label = el.querySelector("b")!.firstChild!;
        const original = label.nodeValue;
        label.nodeValue = "WWWWWWWWWWWWWWWW";
        const fits = el.scrollWidth <= el.clientWidth + 1;
        label.nodeValue = original;
        return fits;
      }),
    ),
  ).toBe(true);
  await prizes.first().click();
  await expect(prizes.first()).toContainText("You");
  await expect(tv.locator(".hs-awards b").first()).not.toHaveText("Open");
  await expect(page.locator(".hs-notice")).toHaveText("You claimed Early Five");
  await capture(page, "phone-housie-claim");
  await tvSizes(tv, "housie-claim");
  await expect(prizes.last()).toHaveAttribute("data-ready", "true", { timeout: 55000 });
  const guest = phones[1];
  if (!guest) throw Error("Missing guest phone");
  const line = guest.locator(".hs-prizes button").nth(1);
  await expect(line).toHaveAttribute("data-ready", "true", { timeout: 30000 });
  await line.click();
  await expect(line).toContainText("You");
  await expect(prizes.nth(1)).toHaveAttribute("data-taken", "true");
  await prizes.last().click();
  await expect(tv.locator(".tv-win")).toContainText("wins");
  await expect(page.locator(".match-overlay")).toContainText("You claimed Full House");
  await expect(guest.locator(".match-overlay")).toContainText("claimed Full House");
  await expect(page.locator(".hs-notice")).toHaveText("Game over");
  await expect(prizes.nth(2)).toContainText("Unclaimed");
  await capture(page, "phone-housie-result");
  await tvSizes(tv, "housie-result");
  for (const p of phones) await expect(button(p, "Play again")).toBeVisible();
  await expect(tv.locator(".tv-next")).toContainText("0 of 5 ready", { timeout: 25000 });
  await expect(tv.locator(".tv-next")).toContainText("Housie");
  for (const p of phones) await button(p, "Play again").click();
  await expect(page.locator(".housie")).toHaveAttribute("data-calls", "0");
  await expect(page.locator(".hs-ticket [aria-pressed=true]")).toHaveCount(0);
  await Promise.all([...phones.slice(1), tv].map((p) => p.close()));
});
