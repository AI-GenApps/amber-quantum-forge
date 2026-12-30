import { expect, type Page, test } from "@playwright/test";
import { button, create, enter, tile } from "./group-helpers";

async function start(host: Page, other: Page, game: string, first = host) {
  await tile(host, game).click();
  for (const p of [first, other]) await button(p, "Ready").click({ timeout: 15000 });
  for (const p of [first, other])
    await expect(p.locator("[data-live=true]")).toBeVisible({ timeout: 15000 });
}
async function capture(p: Page, name: string) {
  if (process.env.LINEUP_SHOTS)
    await p.screenshot({ path: process.env.LINEUP_SHOTS + "/" + name + ".png" });
}
async function watch(p: Page) {
  await expect(p.getByText("You’re next")).toBeVisible();
  await expect(p.locator(".online-board")).toHaveCount(0);
  await p.reload();
  await expect(p.getByText("You’re next")).toBeVisible();
}

test("three phones rotate after Chess and a full Tic Tac Toe match", async ({
  page: host,
  browser,
}) => {
  const second = await browser.newPage({ viewport: { width: 320, height: 568 } });
  const third = await browser.newPage({ viewport: host.viewportSize() });
  await third.addInitScript(() => {
    const send = WebSocket.prototype.send;
    let hold = true;
    window.addEventListener("release-report", () => {
      hold = false;
    });
    WebSocket.prototype.send = function (data) {
      if (hold && typeof data === "string" && JSON.parse(data).type === "finish") {
        window.addEventListener("release-report", () => send.call(this, data), { once: true });
        return;
      }
      send.call(this, data);
    };
  });
  const link = await create(host);
  await enter(host, second, link);
  await enter(host, third, link);
  const line = host.locator(".room-line");
  await expect(line).toContainText("You vs Star");
  await capture(host, "lobby");
  await start(host, second, "chess");
  await watch(third);
  await expect(third.getByText("Sun’s turn")).toBeVisible();
  await capture(third, "watcher");
  for (const [i, move] of ["f2f3", "e7e5", "g2g4", "d8h4"].entries()) {
    const [p, role] = i % 2 ? ([second, "p2"] as const) : ([host, "p1"] as const);
    await expect(p.getByTestId("chs-" + role)).toHaveAttribute("data-enabled", "true");
    for (const square of [move.slice(0, 2), move.slice(2)])
      await p.getByTestId("chs-key-" + role + "-" + square).dispatchEvent("click");
  }
  for (const p of [host, second, third]) {
    await expect(p.locator(".room-finish h1")).toHaveText(p === second ? "You win" : "Star wins");
    await expect(p.getByText(/Up next · /)).toBeVisible();
  }
  await expect(host.getByTestId("chs-p1")).toHaveAttribute("data-plies", "5");
  await expect(second.getByTestId("chs-p2")).toHaveAttribute("data-plies", "5");
  await expect(third.locator(".online-board")).toHaveCount(0);
  await capture(host, "chess-player");
  await capture(third, "chess-watcher");
  await button(host, "Room lobby").click();
  await expect(third.getByText("Star wins")).toBeVisible();
  await expect(line).toContainText("Star vs Moon");
  await capture(host, "chess-lobby");
  const wins = (seat: number) => host.locator('.room-ranking [data-seat="' + seat + '"] strong');
  await expect(wins(2)).toHaveText("1 win");
  await expect(wins(3)).toHaveText("0 wins");
  await start(host, third, "tic-tac-toe", second);
  await watch(host);
  await expect(button(host, "Back to games")).toHaveCount(0);
  await button(host, "Game menu").click();
  await button(host, "Change game").click();
  await expect(host.getByText(/ends the unfinished game/)).toBeVisible();
  await button(host, "Keep playing").click();
  await button(host, "Back to game").click();
  for (const round of [1, 2, 3]) {
    for (const cell of round === 2 ? [3, 0, 4, 1, 6, 2] : [0, 3, 1, 4, 2]) {
      const p = cell < 3 ? second : third;
      await expect(p.getByText("Your turn")).toBeVisible({ timeout: 12000 });
      await p
        .getByTestId(`board-${p === second ? "p1" : "p2"}-tap-${cell % 3}-${Math.floor(cell / 3)}`)
        .dispatchEvent("click");
    }
    if (round < 3)
      await expect(third.locator(".online-board")).toHaveAttribute("data-score-p1", String(round));
  }
  await expect(second.getByText("Waiting for confirmation…")).toBeVisible();
  await expect(button(second, "Rematch")).toHaveCount(0);
  await third.evaluate(() => window.dispatchEvent(new Event("release-report")));
  for (const p of [second, third]) {
    await expect(p.locator(".online-board")).toHaveAttribute("data-phase", "match-end");
    await expect(p.locator(".online-board")).toHaveAttribute("data-score-p1", "3");
  }
  await expect(host.getByText("Star wins")).toBeVisible();
  await expect(host.getByText("Up next · Star vs You")).toBeVisible();
  await button(host, "Room lobby").click();
  await expect(line).toContainText("Star vs You");
  await expect(wins(2)).toHaveText("2 wins");
  await expect(wins(1)).toHaveText("0 wins");
  await expect(wins(3)).toHaveText("0 wins");
  await button(host, "Choose players").click();
  const dialog = host.getByRole("dialog");
  for (const name of ["Moon", "You", "Done"])
    await dialog.getByRole("button", { name, exact: true }).click();
  await expect(line).toContainText("Moon vs You");
  await second.close();
  await third.close();
});

test("a phone without peer support can join and leave while two people play", async ({
  page: host,
  browser,
}) => {
  const guest = await browser.newPage({ viewport: host.viewportSize() });
  const watcher = await browser.newPage({ viewport: { width: 320, height: 568 } });
  await watcher.addInitScript(() => Reflect.deleteProperty(window, "RTCPeerConnection"));
  const link = await create(host);
  await enter(host, guest, link);
  await start(host, guest, "chess");
  await host.getByTestId("chs-key-p1-e2").dispatchEvent("click");
  await host.getByTestId("chs-key-p1-e4").dispatchEvent("click");
  await expect(guest.getByTestId("chs-p2")).toHaveAttribute("data-plies", "2");
  await button(host, "Game menu").click();
  await enter(host, watcher, link);
  await expect(watcher.getByText("Star’s turn")).toBeVisible();
  await button(watcher, "Room lobby").click();
  await expect(watcher.locator(".room-line")).toContainText("In line · You");
  await button(watcher, "Room menu").click();
  const confirm = watcher.waitForEvent("dialog");
  const leaving = button(watcher, "Leave room").click();
  const dialog = await confirm;
  expect(dialog.message()).not.toContain("game will end");
  await dialog.accept();
  await leaving;
  await expect(watcher.locator(".room-lobby")).toHaveCount(0);
  await button(host, "Back to game").click();
  await guest.getByTestId("chs-key-p2-e7").dispatchEvent("click");
  await guest.getByTestId("chs-key-p2-e5").dispatchEvent("click");
  await expect(host.getByTestId("chs-p1")).toHaveAttribute("data-plies", "3");
  await guest.close();
  await watcher.close();
});

if (process.env.THEME_ROOMS === "1")
  test("line and watcher fit every appearance on both phone sizes", async ({
    page: host,
    browser,
  }) => {
    const second = await browser.newPage({ viewport: host.viewportSize() });
    const context = await browser.newContext({ viewport: host.viewportSize() });
    const third = await context.newPage();
    const link = await create(host);
    await enter(host, second, link);
    await enter(host, third, link);
    const settings = await context.newPage();
    for (const screen of [".room-line", ".room-watching"]) {
      if (screen === ".room-watching") await start(host, second, "chess");
      for (const theme of ["pop", "rush", "club", "puff", "byte"]) {
        await settings.goto("/settings/appearance");
        await settings
          .locator(".samples button")
          .filter({ hasText: new RegExp(theme, "i") })
          .click();
        await button(settings, "Apply").click();
        await expect(settings.locator("html")).toHaveAttribute("data-duo-theme", theme);
        await expect(button(settings, "Apply")).toBeEnabled();
        await third.reload();
        await expect(third.locator("html")).toHaveAttribute("data-duo-theme", theme);
        for (const size of [
          { width: 320, height: 568 },
          { width: 390, height: 844 },
        ]) {
          await third.setViewportSize(size);
          const box = third.locator(screen);
          await expect(box).toBeVisible();
          expect(await box.evaluate((el) => el.scrollWidth <= el.clientWidth)).toBe(true);
          await capture(third, theme + "-" + size.width + "-" + screen.slice(1));
        }
      }
    }
    await second.close();
    await context.close();
  });
