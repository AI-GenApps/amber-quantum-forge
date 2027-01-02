import { expect, type Page, test } from "@playwright/test";
import { version } from "@repo/duo-protocol";
import { automaticResume, button, create, enter, tile } from "./group-helpers";

async function reopen(page: Page) {
  const url = page.url();
  await page.goto(url, { waitUntil: "domcontentloaded" });
  expect(
    await page.evaluate(() => performance.getEntriesByType("navigation")[0]?.toJSON().type),
  ).toBe("navigate");
}

for (const game of ["chess", "tic-tac-toe"]) {
  test("same-tab navigation restores both seats in " + game, async ({ page: host, browser }) => {
    const guest = await browser.newPage();
    await enter(host, guest, await create(host));
    await tile(host, game).click();
    for (const p of [host, guest]) await button(p, "Ready").click({ timeout: 15000 });
    await expect(host.locator("[data-live=true]")).toBeVisible({ timeout: 15000 });
    const chess = game === "chess";
    if (chess) {
      await host.getByTestId("chs-key-p1-e2").dispatchEvent("click");
      await host.getByTestId("chs-key-p1-e4").dispatchEvent("click");
      await expect(guest.getByTestId("chs-p2")).toHaveAttribute("data-plies", "2");
    } else {
      await host.getByTestId("board-p1-tap-0-0").click();
      await expect(guest.getByText("Your turn")).toBeVisible();
    }
    for (const p of [guest, host]) {
      await expect(p).toHaveURL(new RegExp("/multiplayer/play/" + game + "$"));
      await reopen(p);
      if (!chess) await automaticResume(host, guest);
      for (const q of [host, guest]) {
        await expect(q.locator("[data-live=true]")).toBeVisible({ timeout: 15000 });
        if (chess)
          await expect(q.getByTestId(q === host ? "chs-p1" : "chs-p2")).toHaveAttribute(
            "data-plies",
            "2",
          );
        else await expect(q.locator(".ttt-mark--p1").first()).toBeVisible();
      }
    }
    if (chess) {
      await guest.getByTestId("chs-key-p2-e7").dispatchEvent("click");
      await guest.getByTestId("chs-key-p2-e5").dispatchEvent("click");
      await expect(host.getByTestId("chs-p1")).toHaveAttribute("data-plies", "3");
    } else {
      await guest.getByTestId("board-p2-tap-1-0").click();
      await expect(host.getByText("Your turn")).toBeVisible();
    }
    await guest.close();
  });
}

test("duplicating a lobby transfers the seat only once", async ({ page: host, browser }) => {
  const guest = await browser.newPage();
  await enter(host, guest, await create(host));
  await expect(guest.locator(".room-pair")).toBeVisible();
  let retries = 0;
  host.on("websocket", () => retries++);
  const opened = host.waitForEvent("popup");
  await host.evaluate(() => {
    window.open(location.href, "_blank");
  });
  const copy = await opened;
  await expect(copy.locator(".room-pair")).toBeVisible();
  await expect(host.getByRole("alert")).toBeVisible();
  await tile(copy, "chess").click();
  for (const p of [copy, guest]) await button(p, "Ready").click({ timeout: 15000 });
  await expect(copy.locator("[data-live=true]")).toBeVisible({ timeout: 15000 });
  await copy.getByTestId("chs-key-p1-e2").dispatchEvent("click");
  await copy.getByTestId("chs-key-p1-e4").dispatchEvent("click");
  await expect(guest.getByTestId("chs-p2")).toHaveAttribute("data-plies", "2");
  expect(retries).toBe(0);
  await guest.close();
});

test("a new invitation wins over saved credentials and entry paths stay independent", async ({
  page,
  browser,
}) => {
  const other = await browser.newPage();
  await create(page);
  const link = await create(other);
  for (const path of ["/multiplayer", "/multiplayer/create", "/multiplayer/join"]) {
    await page.goto(path);
    await page.reload();
    await expect(page.locator("#app button").first()).toBeVisible();
    expect(new URL(page.url()).pathname).toBe(path);
  }
  await page.goto("/multiplayer/lobby" + new URL(link).hash);
  await button(page, "Ask to join").click();
  await button(other, "Let them in").click();
  await expect(other.locator(".room-pair")).toBeVisible();
  await other.close();
});

test("missing and invalid room credentials cannot restore a seat", async ({ page }) => {
  await page.goto("/multiplayer/lobby");
  await expect(page.getByRole("alert")).toContainText("no longer available");
  await page.evaluate(() => sessionStorage.setItem("duo.party.resume", "host:invalid"));
  await page.goto("/multiplayer/play/chess");
  await expect(page.getByRole("alert")).toContainText("no longer available");
});

test("a closed room is reported as expired even with its former key", async ({ page }) => {
  await create(page);
  const storage = await page.evaluate(() =>
    Object.fromEntries(
      Object.entries(sessionStorage).filter(([k]) => k.startsWith("duo.party.resume")),
    ),
  );
  await button(page, "Room menu").click();
  page.once("dialog", (d) => d.accept());
  await button(
    page,
    storage["duo.party.resume.version"] === "party-4" ? "Delete room" : "Close room",
  ).click();
  await expect(page.locator(".room-lobby")).toHaveCount(0);
  await expect
    .poll(() => page.evaluate(() => sessionStorage.getItem("duo.party.resume")))
    .toBeNull();
  await page.evaluate((values) => {
    for (const [k, v] of Object.entries(values)) sessionStorage.setItem(k, v);
  }, storage);
  await page.goto("/multiplayer/lobby");
  await expect(page.getByRole("alert")).toContainText("no longer available");
});

test("a network failure during lobby restore retries the same seat", async ({ page }) => {
  const link = await create(page);
  await page.route("**/parties/*/summary", (route) => route.abort());
  let attempts = 0;
  await page.routeWebSocket(/\/signal/, (socket) => {
    if (++attempts === 1) socket.close({ code: 1011 });
    else socket.connectToServer();
  });
  await reopen(page);
  await expect(page.getByLabel("Invitation link")).toHaveValue(link, { timeout: 15000 });
  await expect.poll(() => attempts).toBeGreaterThanOrEqual(2);
  await expect(page.getByText("Reconnecting to the room…")).toHaveCount(0);
});

test("a replaced legacy tab neither retries nor deletes the new connection", async ({
  page: host,
  browser,
}) => {
  await legacy(host);
  await host.goto("/multiplayer/lobby");
  const link = await host.getByLabel("Invitation link", { exact: true }).inputValue();
  const opened = host.waitForEvent("popup");
  await host.evaluate(() => {
    window.open(location.href, "_blank");
  });
  const copy = await opened;
  await expect(host.getByText("This room is open in another tab.")).toBeVisible({ timeout: 10000 });
  const guest = await browser.newPage();
  await guest.goto(link);
  await button(guest, "Join").click();
  for (const p of [copy, guest]) await button(p, "Ready").click({ timeout: 15000 });
  await expect(copy.getByText("Your turn")).toBeVisible({ timeout: 15000 });
  await guest.close();
});

async function legacy(host: Page) {
  await host.goto("/");
  await host.evaluate(async (version) => {
    const response = await fetch("/api/duo/v1/rooms", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ version, game: "tic-tac-toe" }),
    });
    if (!response.ok) throw Error("Unable to create a legacy room");
    sessionStorage.setItem("duo.phone.guest", await response.text());
  }, version);
}
test("a later party admission supersedes the older v1 seat", async ({ page: host, browser }) => {
  const guest = await browser.newPage();
  await legacy(guest);
  await guest.goto("/multiplayer/lobby");
  await expect(guest.getByLabel("Invitation link", { exact: true })).toBeVisible();
  await enter(host, guest, await create(host));
  await expect(guest.locator(".room-pair")).toBeVisible();
  expect(await guest.evaluate(() => sessionStorage.getItem("duo.phone.guest"))).toBeNull();
  await guest.goto("/multiplayer/lobby");
  await expect(guest.locator(".room-pair")).toBeVisible();
  await guest.close();
});

test("a move lost by a dead connection is sent again by itself", async ({
  page: host,
  browser,
}) => {
  const guest = await browser.newPage({ viewport: { width: 390, height: 844 } });
  let dropped = 0;
  for (const p of [host, guest])
    await p.routeWebSocket(/\/signal/, (socket) => {
      const server = socket.connectToServer();
      let dead = false;
      // The first move vanishes, and after it nothing crosses this connection either way.
      socket.onMessage((message) => {
        if (!dropped && String(message).includes('"type":"move"')) {
          dropped++;
          dead = true;
        }
        if (!dead) server.send(message);
      });
      server.onMessage((message) => {
        if (!dead) socket.send(message);
      });
    });
  await enter(host, guest, await create(host));
  await tile(host, "tint-twist").click();
  for (const p of [host, guest]) await button(p, "Ready").click({ timeout: 15000 });
  const ready = '[data-testid^="tt-p"][data-enabled="true"]';
  await expect
    .poll(async () => (await host.locator(ready).count()) + (await guest.locator(ready).count()))
    .toBe(1);
  const active = (await host.locator(ready).count()) ? host : guest;
  const pile = active.locator(".tt-pile strong");
  const before = Number(await pile.innerText());
  await active.getByTestId("tt-draw").click();
  await expect.poll(() => dropped).toBe(1);
  // Nobody taps again: the phone reconnects and the card is drawn exactly once.
  await expect(pile).toHaveText(String(before - 1), { timeout: 20000 });
  await expect(active.locator(".tt-card")).toHaveCount(8);
  await guest.close();
});
