import { expect, test } from "@playwright/test";
import { button, create, enter, tile } from "./group-helpers";
import { capture, connect } from "./tv-capture";
import { inspectLooks, selectLook, tvSizes } from "./tv-layout";

const game = "crazy-eights";
test("Crazy Eights opens a saved room without local controls", async ({ page }) => {
  await page.goto("/");
  await tile(page, game).click();
  await expect(page.getByTestId("start")).toHaveCount(0);
  await button(page, "Create room · 2–5 players").click();
  await expect(button(page, "Create invite")).toBeVisible();
});
test("Crazy Eights five private hands, wild suit, phone and TV reload, result and rematch", async ({
  page,
  browser,
}) => {
  test.setTimeout(240000);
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
  await tile(page, game).click();
  for (const p of phones) await button(p, "Ready").click({ timeout: 15000 });
  const screen = tv.locator(".tv-contest");
  await expect(screen.locator(".tv-standing")).toHaveCount(5);
  const hands = await Promise.all(
    phones.map(async (p) => {
      const cards = p.locator(".ce-hand button");
      await expect(cards).toHaveCount(5);
      return cards.evaluateAll((els) => els.map((el) => Number(el.getAttribute("data-card"))));
    }),
  );
  expect(new Set(hands.flat()).size).toBe(25);
  for (const ids of hands) expect(ids).toEqual([...ids].sort((a, b) => a - b));
  await expect(screen.locator(".ce-hand")).toHaveCount(0);
  await expect(screen).toHaveAttribute("data-turn", "1");
  expect(
    await tv.locator(".tv-standing").evaluateAll((els) =>
      els.every((el) => {
        const node = el.querySelector("b")!.firstChild!;
        const text = node.nodeValue;
        node.nodeValue = "WWWWWWWWWWWWWWWW";
        const ok = el.scrollWidth <= el.clientWidth + 1;
        node.nodeValue = text;
        return ok;
      }),
    ),
  ).toBe(true);
  await expect(button(page, "Draw")).toBeEnabled({ timeout: 15000 });
  if (themed) {
    await inspectLooks(phones, game);
    for (const p of phones) {
      await p.setViewportSize({ width: 360, height: 740 });
      await capture(
        p,
        game + "-" + (await p.locator("html").getAttribute("data-duo-theme")) + "-360",
      );
      await p.setViewportSize({ width: 390, height: 844 });
    }
  }
  await capture(page, "phone-crazy-eights-playing");
  await tvSizes(tv, game + "-playing");
  await button(page, "Draw").click();
  await expect(button(page, "Pass")).toBeEnabled();
  const drawn = await page.locator("[data-new=true]").getAttribute("data-card");
  await Promise.all([page.reload(), tv.reload()]);
  await expect(page.locator("[data-new=true]")).toHaveAttribute("data-card", String(drawn), {
    timeout: 15000,
  });
  await expect(screen).toContainText("drew a card");
  await expect(button(page, "Pass")).toBeEnabled({ timeout: 15000 });
  await button(page, "Pass").click();
  let wild = false;
  const nextTap = new Map<number, number>();
  for (let seq = 2; seq < 1000; seq++) {
    await expect(screen).toHaveAttribute("data-seq", String(seq), { timeout: 15000 });
    if (await tv.locator(".tv-win").count()) break;
    const seat = Number(await screen.getAttribute("data-turn"));
    const p = phones[seat - 1]!;
    const field = p.locator(".eights");
    await expect(field).toHaveAttribute("data-seq", String(seq));
    await expect(field).toHaveAttribute("data-acting", "true");
    const delay = (nextTap.get(seat) ?? 0) - Date.now();
    if (delay > 0) await new Promise((resolve) => setTimeout(resolve, delay));
    nextTap.set(seat, Date.now() + 200);
    const eight = field.locator("[data-wild=true]:enabled").first();
    const regular = field.locator("[data-wild=false]:enabled").first();
    if ((await eight.count()) && (!wild || !(await regular.count()))) {
      await eight.click();
      if (!wild) {
        await button(p, "Back to hand").click();
        await eight.click();
        await capture(p, "phone-crazy-eights-suit");
      }
      await field.locator(".ce-picker button").nth(1).click();
      if (!wild) {
        await expect(screen).toHaveAttribute("data-seq", String(seq + 1));
        await expect(screen.locator(".ce-suit")).toContainText("Hearts");
        await expect(screen.locator(".ce-suit strong")).toHaveCSS("color", "rgb(196, 41, 67)");
        await expect(p.locator(".ce-suit strong")).toHaveCSS(
          "color",
          await p.locator(".ce-suit").evaluate((el) => getComputedStyle(el).color),
        );
        await tvSizes(tv, game + "-suit");
        wild = true;
      }
    } else if (wild && (await regular.count())) await regular.click();
    else await field.locator(".ce-actions button:enabled").click();
  }
  expect(wild).toBe(true);
  await expect(tv.locator(".tv-win")).toContainText("wins");
  await tvSizes(tv, game + "-result");
  for (const p of phones) await expect(button(p, "Play again")).toBeVisible();
  await capture(page, "phone-crazy-eights-result");
  await expect(tv.locator(".tv-next")).toContainText("0 of 5 ready", { timeout: 25000 });
  await expect(tv.locator(".tv-next")).toContainText("Crazy Eights");
  for (const p of phones) await button(p, "Play again").click();
  await expect(screen).toHaveAttribute("data-turn", "2", { timeout: 15000 });
  for (const p of phones) await expect(p.locator(".ce-hand button")).toHaveCount(5);
  await Promise.all([...phones.slice(1), tv].map((p) => p.close()));
});

test("Crazy Eights fits 15 cards at 320 px and settles after two dry passes", async ({
  page,
  browser,
}) => {
  test.setTimeout(120000);
  const guest = await browser.newPage({
    viewport: { width: 320, height: 568 },
    reducedMotion: "reduce",
  });
  await page.setViewportSize({ width: 320, height: 568 });
  const link = await create(page);
  await enter(page, guest, link);
  await tile(page, game).click();
  const phones = [page, guest];
  for (const p of phones) await button(p, "Ready").click({ timeout: 15000 });
  for (let i = 0; i < 37; i++) {
    const p = phones[i % 2]!;
    await expect(button(p, "Draw")).toBeEnabled({ timeout: 15000 });
    await button(p, "Draw").click();
    await expect(button(p, "Pass")).toBeEnabled();
    if (i === 35) {
      const cards = p.locator(".ce-hand button");
      await expect(cards).toHaveCount(25);
      for (const card of [cards.last(), cards.first()]) {
        await card.scrollIntoViewIfNeeded();
        await expect(card).toBeInViewport({ ratio: 0.99 });
        expect(
          await card.evaluate((el) => {
            const r = el.getBoundingClientRect();
            return (
              r.width >= 44 &&
              r.height >= 44 &&
              el.contains(document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2))
            );
          }),
        ).toBe(true);
      }
    }
    if (i === 15) {
      for (const phone of phones) {
        const cards = phone.locator(".ce-hand button");
        await expect(cards).toHaveCount(15);
        expect(
          await cards.evaluateAll((els) =>
            els.every((el) => {
              const r = el.getBoundingClientRect();
              return (
                r.width >= 44 &&
                r.height >= 44 &&
                r.top >= 0 &&
                r.bottom <= innerHeight &&
                r.left >= 0 &&
                r.right <= innerWidth &&
                el.scrollWidth <= el.clientWidth + 1
              );
            }),
          ),
        ).toBe(true);
        await capture(phone, "large-hand-" + (phone === page ? "waiting" : "acting"));
      }
    }
    await button(p, "Pass").click();
    await expect(p.locator(".eights")).toHaveAttribute("data-acting", "false");
    await p.waitForTimeout(120);
  }
  for (const p of [guest, page]) {
    await expect(button(p, "Pass")).toBeEnabled();
    await expect(button(p, "Draw")).toBeDisabled();
    await button(p, "Pass").click();
  }
  for (const p of phones) {
    await expect(button(p, "Play again")).toBeVisible();
    await expect(p.locator(".contest-totals")).toContainText("pts");
  }
  await guest.close();
});
