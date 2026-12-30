import { expect, type Page, test } from "@playwright/test";
import { contests } from "@repo/duo-protocol/games";
import { button, create, enter, tile } from "./group-helpers";
import { capture, connect } from "./tv-capture";

async function tvSizes(tv: Page, stage: string) {
  for (const width of [1280, 1920, 3840]) {
    await tv.setViewportSize({ width, height: (width * 9) / 16 });
    await tv.evaluate(() => document.fonts.ready);
    expect(
      await tv
        .locator(".tv-standing,.tv button,.tv-play>svg,.tv-current,.tv-win,.tv-options,.tv header")
        .evaluateAll((els) =>
          els.every((el) => {
            const r = el.getBoundingClientRect();
            return (
              r.left >= innerWidth * 0.05 &&
              r.right <= innerWidth * 0.95 &&
              r.top >= innerHeight * 0.05 &&
              r.bottom <= innerHeight * 0.95
            );
          }),
        ),
    ).toBe(true);
    if (width === 1280) await capture(tv, stage);
  }
  await tv.setViewportSize({ width: 1280, height: 720 });
}
async function phonesAtSizes(p: Page, q: Page, game: string) {
  for (const [role, phone] of [
    ["acting", p],
    ["waiting", q],
  ] as const) {
    for (const size of [
      { width: 320, height: 568 },
      { width: 390, height: 844 },
    ]) {
      await phone.setViewportSize(size);
      await expect(phone.locator(".contest")).toHaveAttribute(
        "data-acting",
        String(role === "acting"),
      );
      expect(
        await phone
          .locator(".contest")
          .evaluate(
            (el) => el.scrollHeight <= el.clientHeight + 1 && el.scrollWidth <= el.clientWidth + 1,
          ),
      ).toBe(true);
      await capture(phone, game + "-" + role + "-" + size.width);
    }
  }
}
async function swipe(p: Page, bowl: boolean, seat: number) {
  const area = p.locator(bowl ? ".contest-lane" : ".contest-darts");
  if (bowl) await expect(area).toHaveAttribute("data-rolling", "false");
  const finish =
    !bowl &&
    seat === 1 &&
    (await p.locator(".contest-totals [data-current=true] b").textContent()) === "1";
  const box = await area.boundingBox();
  if (!box) throw Error("Missing throw area");
  const x = box.x + box.width * 0.5,
    y = box.y + box.height * 0.8;
  await p.mouse.move(x, y);
  await p.mouse.down();
  await p.mouse.move(
    x + (bowl && seat !== 1 ? seat * 22 : finish ? 50 : 0),
    y - (bowl ? 220 : finish ? 0 : 50),
    { steps: 2 },
  );
  await p.mouse.up();
}
for (const game of contests)
  for (const size of [3, 5]) {
    test("Room contest " + game + " with " + size + " phones and TV", async ({ page, browser }) => {
      test.setTimeout(240000);
      const tv = await browser.newPage();
      const phones = [
        page,
        ...(await Promise.all(Array.from({ length: size - 1 }, () => browser.newPage()))),
      ];
      const themed = size === 5 && process.env.THEME_ROOMS === "1";
      if (themed) await Promise.all(phones.map(selectLook));
      const link = await create(page);
      for (const p of phones.slice(1)) await enter(page, p, link);
      await connect(tv, page);
      await tile(page, game).click();
      for (const p of phones) await button(p, "Ready").click({ timeout: 15000 });
      const screen = tv.locator(".tv-contest");
      await expect(screen.locator(".tv-standing")).toHaveCount(size);
      for (const p of phones) await expect(p.locator(".contest-totals>div")).toHaveCount(size);
      const dice = game === "dice-sheet";
      let seq = 0;
      for (; seq < 210; seq++) {
        await expect(screen).toHaveAttribute("data-seq", String(seq));
        if (await tv.locator(".tv-win").count()) break;
        const seat = Number(await screen.getAttribute("data-turn"));
        const p = phones[seat - 1]!,
          q = phones[seat % size]!;
        await expect(p.locator(".room-field")).toHaveAttribute("data-move", String(seq));
        await expect(p.locator(".contest")).toHaveAttribute("data-acting", "true", {
          timeout: 15000,
        });
        if (seq === 1) {
          const scores = await q.locator(".contest-totals").innerText();
          await q.reload({ waitUntil: "domcontentloaded" });
          await expect(q.locator(".contest-totals")).toHaveText(scores, {
            useInnerText: true,
            timeout: 15000,
          });
          await tv.reload();
          await expect(screen).toHaveAttribute("data-seq", "1");
        }
        if (seq === (dice ? size * 4 + 2 : size * 2)) {
          if (size === 5) {
            await phonesAtSizes(p, q, game);
            if (themed) await inspectLooks(phones, game);
            await tvSizes(tv, game + "-mid");
          }
          for (const phone of [...phones, tv])
            await phone.emulateMedia({ reducedMotion: "reduce" });
        }
        if (dice) {
          const pick = p.locator(".contest-sheet button:enabled").first();
          if (await pick.count()) {
            if (seq === size * 4 + 1) await button(p, "Die 1").click();
            else await pick.click();
          } else await button(p, "Roll dice").click();
        } else await swipe(p, game === "ten-pin-bowling", seat);
        await expect(q.locator(".room-field")).toHaveAttribute("data-move", String(seq + 1));
      }
      await expect(tv.locator(".tv-win")).toHaveText(/wins|Draw/);
      for (const p of phones) await expect(button(p, "Play again")).toBeVisible();
      if (size === 5) await tvSizes(tv, game + "-result");
      await Promise.all([...phones.slice(1), tv].map((p) => p.close()));
    });
  }

const looks = ["pop", "rush", "club", "puff", "byte"];
async function selectLook(phone: Page, i: number) {
  const theme = looks[i]!;
  await phone.goto("/settings/appearance");
  await phone
    .locator(".samples button")
    .filter({ hasText: new RegExp(theme, "i") })
    .click();
  await button(phone, "Apply").click();
  await expect(button(phone, "Apply")).toBeEnabled();
  await expect(phone.locator("html")).toHaveAttribute("data-duo-theme", theme);
}
async function inspectLooks(phones: Page[], game: string) {
  for (const [i, p] of phones.entries()) {
    await expect(p.locator("html")).toHaveAttribute("data-duo-theme", looks[i]!);
    for (const size of [
      { width: 320, height: 568 },
      { width: 390, height: 844 },
    ]) {
      await p.setViewportSize(size);
      await p.evaluate(() => document.fonts.ready);
      await capture(p, game + "-" + looks[i] + "-" + size.width);
      const overflow = await p
        .locator(".contest,.contest-sheet button,.contest-totals")
        .evaluateAll((els) =>
          els
            .filter(
              (el) => el.clientWidth + 1 < el.scrollWidth || el.clientHeight + 1 < el.scrollHeight,
            )
            .map((el) => [el.className || el.textContent, el.scrollWidth, el.scrollHeight]),
        );
      expect(overflow, looks[i] + " at " + size.width).toEqual([]);
    }
  }
}

test("Returning contest watcher sees live dice without player controls", async ({
  page,
  browser,
}) => {
  const guest = await browser.newPage();
  const watcher = await browser.newPage();
  const link = await create(page);
  await enter(page, guest, link);
  await enter(page, watcher, link);
  await expect(watcher.locator(".room-line")).toBeVisible();
  await watcher.goto("about:blank");
  await expect(page.locator(".room-line")).toContainText("away");
  await tile(page, "dice-sheet").click();
  for (const p of [page, guest]) await button(p, "Ready").click();
  await watcher.goBack();
  await expect(watcher.locator(".contest")).toHaveAttribute("data-acting", "false", {
    timeout: 15000,
  });
  await expect(watcher.locator(".contest-totals>div")).toHaveCount(2);
  await expect(button(page, "Roll dice")).toBeEnabled();
  await button(page, "Roll dice").click();
  await expect(watcher.locator(".room-field")).toHaveAttribute("data-move", "1");
  await expect(button(watcher, "Die 1")).toBeDisabled();
  await button(watcher, "Game menu").click();
  await expect(watcher.getByText("Only the host can change the game")).toBeVisible();
  await expect(button(watcher, "Ask to change game")).toHaveCount(0);
  await button(watcher, "Room lobby").click();
  await button(watcher, "Room menu").click();
  const confirm = watcher.waitForEvent("dialog");
  const leaving = button(watcher, "Leave room").click();
  const dialog = await confirm;
  expect(dialog.message()).not.toContain("game will end");
  await dialog.accept();
  await leaving;
  await expect(watcher.locator(".room-lobby")).toHaveCount(0);
  await button(page, "Die 1").click();
  await expect(guest.locator(".room-field")).toHaveAttribute("data-move", "2");
  await Promise.all([guest.close(), watcher.close()]);
});
