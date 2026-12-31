import { type BrowserContext, expect, type Page, test } from "@playwright/test";
import { button, checkScores, create, enter, tile } from "./group-helpers";

async function list(context: BrowserContext, days = 0) {
  const p = await context.newPage();
  if (days) await p.clock.setFixedTime(new Date(Date.now() + days * 86400000));
  await p.goto("/");
  await p.getByRole("button", { name: /One Phone/ }).click();
  await expect(p.locator(".your-rooms")).toBeVisible();
  return p;
}
async function open(p: Page) {
  await p.locator(".your-open").click({ timeout: 8000 });
}
async function capture(p: Page, screen: string) {
  if (!process.env.SAVED_CAPTURES) return;
  const theme = await p.locator("html").getAttribute("data-duo-theme");
  const original = p.viewportSize();
  for (const size of [
    { width: 320, height: 568 },
    { width: 390, height: 844 },
  ]) {
    await p.setViewportSize(size);
    await p.screenshot({
      path: `../../node_modules/.cache/lobby/saved/${theme}-${size.width}-${screen}.png`,
    });
  }
  if (original) await p.setViewportSize(original);
}
async function theme(p: Page, name: string) {
  if (!process.env.SAVED_CAPTURES) return;
  await p.goto("/settings/appearance");
  await p
    .locator(".samples button")
    .filter({ hasText: new RegExp(name, "i") })
    .click();
  await button(p, "Apply").click();
  await expect(p.locator("html")).toHaveAttribute("data-duo-theme", name);
  await expect(button(p, "Apply")).toBeEnabled();
}
async function exit(p: Page, action: string) {
  await button(p, "Room menu").click();
  const dialog = p.waitForEvent("dialog");
  const click = button(p, action).click();
  const confirmation = await dialog;
  const message = confirmation.message();
  await confirmation.accept();
  await click;
  expect(message).toContain(
    action === "Delete room"
      ? "Delete this room and its history for everyone?"
      : "Leave this room?",
  );
  await expect(p.locator(".room-lobby")).toHaveCount(0);
  await expect
    .poll(() => p.evaluate(() => Object.keys(localStorage).some((k) => k.startsWith("duo.saved."))))
    .toBe(false);
}
test("a saved score and history survive closing both tabs, leaving and deleting", async ({
  page: host,
  browser,
  context,
}) => {
  const other = await browser.newContext({ viewport: { width: 320, height: 568 } });
  const guest = await other.newPage();
  await Promise.all([theme(host, "club"), theme(guest, "pop")]);
  for (const p of [host, guest])
    await p.addInitScript(() =>
      localStorage.setItem(
        "duo.phone.profile",
        JSON.stringify({ name: "WillowMoonlightRiver", avatar: "★", color: "gold" }),
      ),
    );
  await enter(host, guest, await create(host));
  await tile(host, "poker").click();
  for (const p of [host, guest]) await button(p, "Ready").click();
  await button(host, "Start game").click();
  await button(host, "Fold").click();
  await expect(guest.locator(".match-overlay")).toContainText("You win!");
  await button(host, "Choose another game").click();
  for (const p of [host, guest])
    await expect(p.locator(".room-score strong")).toHaveText(p === host ? "0 – 1" : "1 – 0");
  await Promise.all([host.close(), guest.close()]);
  const a = await list(context);
  const b = await list(other);
  for (const p of [a, b]) {
    await expect(p.locator(".your-open")).toContainText(
      p === a ? "You trail 0 – 1" : "You lead 1 – 0",
    );
    await capture(p, "list");
    await open(p);
    await expect(p.locator(".room-score strong")).toHaveText(p === a ? "0 – 1" : "1 – 0");
    if (p === a) {
      await expect(p.getByText(/is away/)).toBeVisible();
      await capture(p, "away");
    }
  }
  for (const p of [a, b]) {
    await capture(p, "lobby");
    if (process.env.SAVED_CAPTURES) {
      await button(p, "Search games").click();
      await p.getByRole("searchbox").fill("hold");
      await expect(p.getByRole("button", { name: /^Midnight Hold’em ·/ })).toBeVisible();
      await capture(p, "picker");
      await p.keyboard.press("Escape");
      await expect(button(p, "Search games")).toBeFocused();
    }
    await button(p, "See history").click();
    await expect(p.locator(".room-history")).toContainText("Midnight Hold’em");
    await capture(p, "history");
    await checkScores(p, p === a);
    await p.keyboard.press("Escape");
    await button(p, "Room menu").click();
    await expect(button(p, "Leave room")).toBeVisible();
    await expect(button(p, "Delete room")).toHaveCount(p === a ? 1 : 0);
    await capture(p, p === a ? "delete" : "leave");
    await button(p, "Done").click();
  }
  await exit(b, "Leave room");
  await exit(a, "Delete room");
  await other.close();
});
test("Chess is still playable after three days away", async ({ page: host, browser, context }) => {
  const other = await browser.newContext();
  const guest = await other.newPage();
  await enter(host, guest, await create(host));
  await tile(host, "chess").click();
  for (const p of [host, guest]) await button(p, "Ready").click();
  await expect(host.locator("[data-live=true]")).toBeVisible();
  for (const key of ["e2", "e4"])
    await host.getByTestId("chs-key-p1-" + key).dispatchEvent("click");
  await expect(guest.getByTestId("chs-p2")).toHaveAttribute("data-plies", "2");
  await Promise.all([host.close(), guest.close()]);
  const a = await list(context, 3);
  const b = await list(other, 3);
  await expect(b.locator(".your-open")).toContainText("3 days ago");
  await expect(b.locator(".your-open")).toContainText("Chess unfinished, your turn");
  await open(a);
  await expect(a.getByTestId("chs-p1")).toHaveAttribute("data-turn", "p2");
  await open(b);
  for (const key of ["e7", "e5"]) await b.getByTestId("chs-key-p2-" + key).dispatchEvent("click");
  await expect(a.getByTestId("chs-p1")).toHaveAttribute("data-plies", "3");
  await other.close();
});
test("blocked browser storage explains the limitation and allows play", async ({
  page: host,
  browser,
}) => {
  await host.addInitScript(() =>
    Object.defineProperty(window, "localStorage", {
      get() {
        throw Error("blocked");
      },
    }),
  );
  const guest = await browser.newPage();
  await enter(host, guest, await create(host));
  await expect(host.getByText(/Storage is blocked/)).toBeVisible();
  await button(host, "Back").click();
  await host.getByRole("button", { name: /One Phone/ }).click();
  await open(host);
  await expect(host.locator(".room-pair")).toBeVisible();

  await tile(host, "chess").click();
  for (const p of [host, guest]) await button(p, "Ready").click();
  await expect(host.locator("[data-live=true]")).toBeVisible();
  await expect(host.getByText(/Storage is blocked/)).toBeVisible();
  await button(host, "Game menu").click();
  await button(host, "Back to games").click();
  await host.getByRole("button", { name: /One Phone/ }).click();
  await open(host);
  await expect(host.locator("[data-live=true]")).toBeVisible();
  await guest.close();
});
test("five players keep private Poker hands when one returns", async ({ page: host, browser }) => {
  const link = await create(host);
  const group = [host];
  for (let i = 1; i < 5; i++) {
    const guest = await (await browser.newContext()).newPage();
    await enter(host, guest, link);
    group.push(guest);
  }
  await tile(host, "poker").click();
  for (const p of group) await button(p, "Ready").click();
  await button(host, "Start game").click();
  const hands = await Promise.all(
    group.map((p) => p.locator(".bet-row .hand").textContent({ timeout: 10000 })),
  );
  expect(new Set(hands).size).toBe(5);
  const away = group.pop()!;
  await away.close();
  await expect(host.locator(".stage-player[data-away=true]")).toHaveCount(1);
  await expect(host.locator(".holdem")).toBeVisible();
  const returning = await list(away.context());
  await expect(returning.locator(".your-open")).toContainText("unfinished");
  await open(returning);
  group.push(returning);
  for (const [i, p] of group.entries()) {
    await expect(p.locator(".bet-row .hand")).toHaveText(hands[i]!);
    if (i) await p.context().close();
  }
});
test("an offline confirmation retries on return and counts exactly once", async ({
  page: host,
  browser,
}) => {
  const other = await browser.newContext();
  const guest = await other.newPage();
  await guest.addInitScript(() => {
    const send = WebSocket.prototype.send;
    WebSocket.prototype.send = function (data) {
      if (typeof data === "string" && JSON.parse(data).type === "finish") return;
      send.call(this, data);
    };
  });
  await enter(host, guest, await create(host));
  await tile(host, "tic-tac-toe").click();
  for (const p of [host, guest]) await button(p, "Ready").click({ timeout: 15000 });
  await host.evaluate(() => {
    const write = Storage.prototype.setItem;
    Storage.prototype.setItem = function (k, v) {
      if (k.startsWith("duo.finish.")) throw new DOMException("Full", "QuotaExceededError");
      write.call(this, k, v);
    };
  });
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
  await expect(guest.locator(".match-overlay")).toContainText("wins!");
  await expect
    .poll(() =>
      guest.evaluate(() => Object.keys(localStorage).some((k) => k.startsWith("duo.finish."))),
    )
    .toBe(true);
  await expect(host.getByText(/Result not saved yet/)).toBeVisible();
  await other.setOffline(true);
  await guest.close();
  await button(host, "Choose another game").click();
  await button(host, "See history").click();
  await expect(host.locator(".room-history")).toContainText("Waiting for confirmation");
  await other.setOffline(false);
  const back = await list(other);
  await open(back);
  await expect(host.locator(".room-history")).toContainText("You won");
  await host.keyboard.press("Escape");
  await expect(host.getByText(/Result not saved yet/)).toHaveCount(0);
  for (const p of [host, back]) {
    await expect(p.locator(".room-score strong")).toHaveText(p === host ? "1 – 0" : "0 – 1");
    await button(p, "See history").click();
    await expect(p.locator(".room-history li")).toHaveCount(1);
  }
  await other.close();
});
test("Back keeps the key, an offline list retries without joining, removal can be forgotten", async ({
  page: host,
  browser,
}) => {
  const other = await browser.newContext();
  const guest = await other.newPage();
  await enter(host, guest, await create(host));
  await expect(guest.locator(".room-pair")).toBeVisible();
  await button(guest, "Back").click();
  await expect(host.getByText(/is away/)).toBeVisible();
  let sockets = 0;
  guest.on("websocket", () => sockets++);
  await guest.route("**/summary", (r) => r.abort());
  await guest.getByRole("button", { name: /One Phone/ }).click();
  await expect(guest.locator(".your-rooms")).toContainText("Can’t reach this room");
  await guest.unroute("**/summary");
  await button(guest, "Retry").click();
  await expect(guest.locator(".your-open")).toBeVisible();
  expect(sockets).toBe(0);
  await button(host, "Room menu").click();
  host.once("dialog", (d) => d.accept());
  await button(host, "Remove Star").click();
  await expect(host.locator(".room-pair")).toHaveCount(0);
  const removed = await list(other);
  await expect(removed.locator(".your-rooms")).toContainText("no longer available");
  await button(removed, "Forget").click();
  await expect(removed.locator(".your-rooms")).toHaveCount(0);
  await other.close();
});
test("the host can search and pick the next game while the friend is away", async ({
  page: host,
  browser,
}) => {
  const other = await browser.newContext();
  const guest = await other.newPage();
  await enter(host, guest, await create(host));
  await expect(guest.locator(".room-pair")).toBeVisible();
  await guest.close();
  await expect(host.getByText(/is away/)).toBeVisible();
  await tile(host, "poker").click();
  const poker = button(host, "Play Midnight Hold’em · 2 players");
  await expect(poker).toBeInViewport();
  await expect(poker).toBeDisabled();
  await button(host, "Search games").click();
  await host.getByRole("searchbox").fill("chess");
  await host.getByRole("button", { name: /^Chess ·/ }).click();
  await expect(button(host, "Play Chess · 2 players")).toBeInViewport();
  const back = await list(other);
  await open(back);
  await button(host, "Play Chess · 2 players").click();
  for (const p of [host, back]) await expect(button(p, "Ready")).toBeVisible();
  await other.close();
});
test("leaving transfers the room menu to the remaining owner", async ({ page: host, browser }) => {
  const guest = await browser.newPage();
  await enter(host, guest, await create(host));
  await expect(guest.locator(".room-pair")).toBeVisible();
  await guest.reload();
  await expect(guest.locator(".room-pair")).toBeVisible();
  await exit(host, "Leave room");
  await expect(button(guest, "New code")).toBeVisible();
  await exit(guest, "Delete room");
  await guest.close();
});
