import { expect, type Page, test } from "@playwright/test";
import { button, create, enter, tile } from "./group-helpers";

test("dropped first finishes delay reset until the result is in history", async ({
  page: host,
  browser,
}) => {
  const guest = await browser.newPage();
  for (const p of [host, guest])
    await p.addInitScript(() => {
      const send = WebSocket.prototype.send;
      let dropped = false;
      WebSocket.prototype.send = function (data) {
        if (typeof data === "string" && JSON.parse(data).type === "finish" && !dropped) {
          dropped = true;
          return;
        }
        send.call(this, data);
      };
    });
  await play(host, guest);
  await button(host, "Choose another game").click();
  await expect(host.getByText("Saving result…")).toBeVisible();
  await button(host, "See history").click({ timeout: 15000 });
  await expect(host.locator(".room-history")).toContainText("You won", { timeout: 15000 });
  await guest.close();
});
test("invitation text and placeholder have readable contrast in every appearance", async ({
  page,
}) => {
  for (const theme of ["pop", "byte", "club", "puff", "rush"]) {
    await page.goto("/settings/appearance");
    await page
      .locator(".samples button")
      .filter({ hasText: new RegExp(theme, "i") })
      .click();
    await button(page, "Apply").click();
    await expect(page.locator("html")).toHaveAttribute("data-duo-theme", theme);
    await expect(button(page, "Apply")).toBeEnabled();
    await page.goto("/");
    await page.getByRole("button", { name: /One Phone/ }).click();
    const input = page.getByLabel("Paste invitation link");
    const colors = await input.evaluate((el) => {
      const style = getComputedStyle(el),
        placeholder = getComputedStyle(el, "::placeholder");
      const lum = (rgb: string) =>
        rgb
          .match(/\d+/g)!
          .slice(0, 3)
          .reduce((n, c, i) => {
            const v = Number(c) / 255;
            return (
              n +
              [0.2126, 0.7152, 0.0722][i]! *
                (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4)
            );
          }, 0);
      const a = lum(style.color),
        b = lum(style.backgroundColor);
      return {
        text: style.color,
        placeholder: placeholder.color,
        opacity: placeholder.opacity,
        background: style.backgroundColor,
        light: b > a,
        ratio: (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05),
      };
    });
    console.log(theme, colors);
    expect(colors.ratio).toBeGreaterThanOrEqual(4.5);
    expect(colors.placeholder).toBe(colors.text);
    expect(colors.opacity).toBe("1");
    expect(colors.light).toBe(theme === "pop" || theme === "puff");
  }
});
test("two tabs approved from the same invitation can each recover their own seat", async ({
  page: host,
  browser,
}) => {
  const link = await create(host);
  const context = await browser.newContext();
  const pages = [await context.newPage(), await context.newPage()];
  for (const p of pages) {
    await p.goto(link);
    await button(p, "Ask to join").click();
    await expect(p.getByText("Tell the host your number")).toBeVisible();
  }
  for (const p of pages) {
    await button(host, "Let them in").click({ timeout: 15000 });
    await expect(p.locator(".room-lobby")).toBeVisible();
  }
  const secrets = await Promise.all(
    pages.map((p) => p.evaluate(() => sessionStorage.getItem("duo.party.resume")!.split(".")[1])),
  );
  expect(new Set(secrets).size).toBe(2);
  for (const p of pages) await p.close();
  const list = await context.newPage();
  await list.goto("/");
  await list.getByRole("button", { name: /One Phone/ }).click();
  await expect(list.locator(".your-open")).toHaveCount(2);
  const keys = await list.evaluate(() =>
    Object.keys(localStorage)
      .filter((k) => k.startsWith("duo.saved."))
      .map((k) => JSON.parse(localStorage.getItem(k)!).secret),
  );
  expect(keys).toEqual(expect.arrayContaining(secrets));
  await context.close();
});

async function play(host: Page, guest: Page) {
  await enter(host, guest, await create(host));
  await playRounds(host, guest);
}
async function playRounds(host: Page, guest: Page) {
  await tile(host, "tic-tac-toe").click();
  for (const p of [host, guest]) await button(p, "Ready").click({ timeout: 15000 });
  for (const round of [1, 2, 3]) {
    for (const cell of round === 2 ? [3, 0, 4, 1, 6, 2] : [0, 3, 1, 4, 2]) {
      const p = cell < 3 ? host : guest;
      await expect(p.getByText("Your turn")).toBeVisible({ timeout: 12000 });
      await p
        .getByTestId(`board-${p === host ? "p1" : "p2"}-tap-${cell % 3}-${Math.floor(cell / 3)}`)
        .dispatchEvent("click");
    }
    await expect(guest.locator(".online-board")).toHaveAttribute("data-score-p1", String(round));
  }
}
test("an unconfirmed result warns before leaving and a 4013 does not cause rapid retries", async ({
  page: host,
  browser,
}) => {
  const guest = await browser.newPage();
  await guest.addInitScript(() => {
    const send = WebSocket.prototype.send;
    WebSocket.prototype.send = function (data) {
      if (typeof data === "string" && JSON.parse(data).type === "finish") {
        const attempts = JSON.parse(sessionStorage.getItem("attempts") ?? "[]");
        attempts.push(Date.now());
        sessionStorage.setItem("attempts", JSON.stringify(attempts));
        this.close(4013);
        return;
      }
      send.call(this, data);
    };
  });
  await play(host, guest);
  await button(host, "Choose another game").click();
  const attempts = () =>
    guest.evaluate(() => JSON.parse(sessionStorage.getItem("attempts") ?? "[]") as number[]);
  await expect
    .poll(async () => (await attempts()).length, { timeout: 15000 })
    .toBeGreaterThanOrEqual(2);
  const times = await attempts();
  expect(times[1]! - times[0]!).toBeGreaterThanOrEqual(3900);
  await button(guest, "Room menu").click();
  const dialog = guest.waitForEvent("dialog");
  const click = button(guest, "Leave room").click();
  const warning = await dialog;
  expect(warning.message()).toContain("may not be saved");
  await warning.dismiss();
  await click;
  await expect(guest.locator(".room-lobby")).toBeVisible();
  await guest.close();
});
test("a lost result can be explicitly skipped after ten seconds", async ({
  page: host,
  browser,
}) => {
  const guest = await browser.newPage();
  for (const p of [host, guest])
    await p.addInitScript(() => {
      const send = WebSocket.prototype.send;
      WebSocket.prototype.send = function (data) {
        if (typeof data === "string" && JSON.parse(data).type === "finish") return;
        send.call(this, data);
      };
    });
  await play(host, guest);
  await button(host, "Choose another game").click();
  await expect(host.getByText("Saving result…")).toBeVisible();
  const skip = button(host, "Continue without saving this result");
  await expect(skip).toHaveCount(0);
  await skip.click({ timeout: 15000 });
  await expect(host.locator(".room-lobby")).toBeVisible();
  await tile(host, "poker").click();
  for (const p of [host, guest]) await button(p, "Ready").click();
  await button(host, "Start game").click();
  const folder = await Promise.race(
    [host, guest].map(async (p) => {
      await button(p, "Fold").waitFor();
      return p;
    }),
  );
  await button(folder, "Fold").click();
  await expect((folder === host ? guest : host).locator(".match-overlay")).toContainText(
    "You win!",
  );
  await button(host, "Choose another game").click();
  await button(host, "See history").click();
  await expect(host.locator(".room-history")).toContainText("Midnight Hold’em");
  await guest.close();
});
test("only the guest skips a queued rematch and a new match gets a fresh ID and score", async ({
  page: host,
  browser,
}) => {
  const guest = await browser.newPage();
  for (const p of [host, guest])
    await p.addInitScript(() => {
      const send = WebSocket.prototype.send;
      WebSocket.prototype.send = function (data) {
        if (typeof data === "string" && JSON.parse(data).type === "finish") {
          const id = JSON.parse(data).matchId;
          if (!sessionStorage.getItem("skippedMatch")) sessionStorage.setItem("skippedMatch", id);
          if (sessionStorage.getItem("skippedMatch") === id) return;
          sessionStorage.setItem("nextMatch", id);
        }
        send.call(this, data);
      };
    });
  await play(host, guest);
  for (const p of [host, guest]) await button(p, "Rematch").click();
  await button(guest, "Continue without saving this result").click({ timeout: 15000 });
  for (const p of [host, guest]) await expect(p.locator(".room-lobby")).toBeVisible();
  await playRounds(host, guest);
  await button(host, "Choose another game").click();
  await button(host, "See history").click();
  await expect(host.locator(".room-history")).toContainText("You won");
  for (const p of [host, guest]) {
    const [first, second] = await p.evaluate(() => [
      sessionStorage.getItem("skippedMatch"),
      sessionStorage.getItem("nextMatch"),
    ]);
    expect(first).toBeTruthy();
    expect(second).toBeTruthy();
    expect(second).not.toBe(first);
  }
  await guest.close();
});
