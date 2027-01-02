import { expect, type Page, test } from "@playwright/test";
import { pairGames, pilots } from "@repo/duo-protocol/games";
import { automaticResume, button, chooseAnother, create, enter, tile } from "./group-helpers";

test.skip(process.env.DUO_PARTY_TEST !== "1", "Requires multi-phone rooms");
// The local Worker sometimes never answers an asset request, so read the same build from disk.
async function localAssets(...pages: Page[]) {
  for (const p of pages)
    await p.route("**/assets/*.{js,css}", (route) =>
      route.fulfill({ path: `dist${new URL(route.request().url()).pathname}` }),
    );
}
test("suggest, switch, wait for a seat and remove a player without reusing the code", async ({
  page: host,
  browser,
}) => {
  const guest = await browser.newPage();
  const late = await browser.newPage();
  await localAssets(host, guest, late);
  const link = await create(host);
  await enter(host, guest, link);
  await expect(host.getByText("109 games for 2")).toBeVisible();
  await tile(guest, "tic-tac-toe").click();
  await button(host, "Play this").click();
  for (const p of [host, guest]) await button(p, "Ready").click({ timeout: 15000 });
  await expect(host.getByText("Your turn")).toBeVisible({ timeout: 10000 });
  await host.getByTestId("board-p1-tap-0-0").dispatchEvent("click");
  await expect(guest.getByText("Your turn")).toBeVisible();
  await guest.reload({ waitUntil: "domcontentloaded" });
  await automaticResume(host, guest);
  await expect(guest.getByText("Your turn")).toBeVisible();
  await host.reload({ waitUntil: "domcontentloaded" });
  await automaticResume(host, guest);
  await expect(guest.getByText("Your turn")).toBeVisible();
  await chooseAnother(host);
  await tile(host, "snakes-ladders").click();
  for (const p of [host, guest]) await button(p, "Ready").click();
  await button(host, "Start game").click();
  await button(host, "Roll").click();
  await late.goto(link);
  await button(late, "Ask to join").click();
  await expect(late.getByText(/Waiting for the next game/)).toBeVisible();
  await expect(late.locator(".party-grid")).toHaveCount(0);
  await expect(host.getByText("1 waiting for the next game")).toBeVisible();
  await button(host, "Game menu").click();
  await expect(host.locator(".party-grid")).toHaveAttribute("data-move", "1");
  await expect(button(host, "Let them in")).toHaveCount(0);
  await button(host, "Change game").click();
  await button(host, "Change game").click();
  await button(host, "Let them in").click();
  for (const p of [host, guest, late]) {
    await expect(p.getByText("2 games for 3")).toBeVisible();
    await expect(p.getByTestId("catalog").locator("li")).toHaveCount(2);
    await expect(tile(p, "poker")).toBeVisible();
    await expect(tile(p, "snakes-ladders")).toBeVisible();
  }
  host.once("dialog", (d) => d.accept());
  await button(host, "Room menu").click();
  await host.locator('[data-remove="3"]').click();
  await expect(late.getByRole("alert")).toBeVisible();
  await expect(host.getByText("109 games for 2")).toBeVisible();
  await expect(host.getByLabel("Invitation link")).toHaveCount(0);
  await button(host, "Invite another player").click();
  await button(host, "New code").click();
  await expect(host.getByLabel("Invitation link")).not.toHaveValue(link);
  await guest.close();
  await late.close();
});
async function expectBoards(host: Page, guest: Page, slug: string) {
  for (const p of [host, guest]) {
    const board = p.locator(`.online-board[data-game="${slug}"]`);
    const phone = p === host ? "host" : "guest";
    await expect(board, `${slug} on ${phone}`).toBeVisible({ timeout: 12000 });
  }
}
const pairs = process.env.DUO_ALL_PAIRS === "1" ? pairGames : pilots;
for (let offset = 0; offset < pairs.length; offset += 18) {
  const batch = pairs.slice(offset, offset + 18);
  test(
    "shared room starts pair games " + (offset + 1) + " to " + (offset + batch.length),
    async ({ page: host, browser }) => {
      const guest = await browser.newPage();
      await enter(host, guest, await create(host));
      for (const slug of batch) {
        await tile(host, slug).click();
        for (const p of [host, guest]) await button(p, "Ready").click({ timeout: 15000 });
        await expectBoards(host, guest, slug);
        await chooseAnother(host);
        await expect(guest.getByText("109 games for 2")).toBeVisible();
      }
      await guest.close();
    },
  );
}
async function startTable(host: Page, guest: Page, vote = "Ready", manual = false) {
  for (const p of [host, guest]) await button(p, vote).click({ timeout: 15000 });
  if (manual) await button(host, "Start game").click();
  for (const p of [host, guest]) await expect(p.locator("[data-table]")).toBeVisible();
  await expect(host.locator("[data-live=true]")).toBeVisible();
}
test("private tables isolate hands, survive reload and rotate the deal", async ({
  page: host,
  browser,
}) => {
  const guest = await browser.newPage();
  await enter(host, guest, await create(host));
  await tile(host, "poker").click();
  await startTable(host, guest, "Ready", true);
  const hands = await Promise.all(
    [host, guest].map(async (p) => {
      await expect(p.locator(".bet-row .hand")).toHaveCount(1);
      return p.locator(".bet-row .hand").textContent();
    }),
  );
  expect(hands[0]).not.toEqual(hands[1]);
  await guest.reload({ waitUntil: "domcontentloaded" });
  await expect(guest.locator(".stage-player[data-away=true] small")).toHaveCount(0);
  await expect(guest.locator(".bet-row .hand")).toHaveText(hands[1]!);
  await button(host, "Fold").click();
  await expect(guest.locator(".match-overlay")).toContainText("You win!");
  await startTable(host, guest, "Play again", true);
  await button(guest, "Fold").click();
  await chooseAnother(host);
  for (const slug of [
    "pair-flip",
    "fleet-hunt",
    "mystery-faces",
    "animal-quiz",
    "card-chase",
    "dominoes",
    "tint-twist",
    "truco",
    "rummy",
  ]) {
    await tile(host, slug).click();
    await expect(host.getByAltText("Scan to join the room")).toHaveCount(0);
    await startTable(host, guest);
    await expectBoards(host, guest, slug);
    await chooseAnother(host);
  }
  await guest.close();
});
test("public turn boards share a room and Chess resumes with the same position", async ({
  page: host,
  browser,
}) => {
  const guest = await browser.newPage();
  await enter(host, guest, await create(host));
  await localAssets(host, guest);
  for (const slug of [
    "chess",
    "checkers",
    "wall-dash",
    "dot-bloom",
    "backgammon",
    "dice-sheet",
    "dice-sheet-2",
    "shut-the-box",
    "gomoku",
  ]) {
    await tile(host, slug).click();
    await expect(host.getByAltText("Scan to join the room")).toHaveCount(0);
    await startTable(host, guest);
    await expectBoards(host, guest, slug);
    if (slug === "chess") {
      await host.getByTestId("chs-key-p1-e2").dispatchEvent("click");
      await host.getByTestId("chs-key-p1-e4").dispatchEvent("click");
      await expect(guest.getByTestId("chs-p2")).toHaveAttribute("data-plies", "2");
      await host.reload({ waitUntil: "domcontentloaded" });
      await expect(guest.locator(".stage-player[data-away=true] small")).toHaveCount(0);
      await expect(host.getByTestId("chs-p1")).toHaveAttribute("data-turn", "p2");
      await guest.getByTestId("chs-key-p2-e7").dispatchEvent("click");
      await guest.getByTestId("chs-key-p2-e5").dispatchEvent("click");
      await expect(host.getByTestId("chs-p1")).toHaveAttribute("data-plies", "3");
    }
    await chooseAnother(host);
  }
  await guest.close();
});

if (process.env.THEME_ROOMS === "1") {
  const looks = ["pop", "rush", "club", "puff", "byte"];
  async function choose(page: Page, theme: string) {
    await page.goto("/settings/appearance");
    await page
      .locator(".samples button")
      .filter({ hasText: new RegExp(theme, "i") })
      .click();
    await button(page, "Apply").click();
    await expect(button(page, "Apply")).toBeEnabled();
    await expect(page.locator("html")).toHaveAttribute("data-duo-theme", theme);
  }
  for (const first of looks)
    for (const second of looks)
      test("local themes " + first + " and " + second, async ({ page: host, browser }) => {
        const guest = await browser.newPage();
        await Promise.all([choose(host, first), choose(guest, second)]);
        const link = await create(host);
        await enter(host, guest, link);
        await tile(host, "tic-tac-toe").click();
        for (const p of [host, guest]) await button(p, "Ready").click({ timeout: 15000 });
        await host.getByTestId("board-p1-tap-0-0").dispatchEvent("click", { timeout: 15000 });
        await expect(guest.getByText("Your turn")).toBeVisible();
        await expect(host.locator("html")).toHaveAttribute("data-duo-theme", first);
        await expect(guest.locator("html")).toHaveAttribute("data-duo-theme", second);
        await expect(guest.locator(".ttt-board .ttt-mark--p1 image")).toHaveCount(1);
        await guest.close();
      });
}

for (const [slug, title] of [
  ["chess", "Chess"],
  ["poker", "Midnight Hold’em"],
] as const) {
  test("create a room directly from " + slug, async ({ page: host, browser }) => {
    const guest = await browser.newPage();
    await host.goto("/");
    await tile(host, slug).click();
    await button(host, "Play with friends").click();
    await expect(host.locator(".duo-online h1")).toContainText(new RegExp(title, "i"));
    await button(host, "Create invite").click();
    const input = host.getByLabel("Invitation link");
    await expect(input).toHaveCSS(
      "font-family",
      await host.locator(".room-lobby").evaluate((el) => getComputedStyle(el).fontFamily),
    );
    await enter(host, guest, await input.inputValue());
    await host
      .getByRole("button", { name: new RegExp("Play .*" + title + ".*2 players", "i") })
      .click();
    await expect(host.getByAltText("Scan to join the room")).toHaveCount(0);
    await startTable(host, guest, "Ready", slug === "poker");
    await expect(guest.locator("[data-table]")).toHaveAttribute("data-table", slug);
    await guest.close();
  });
}

if (process.env.THEME_ROOMS === "1") {
  test("room creation follows the selected theme on every phone", async ({ page }) => {
    for (const theme of ["pop", "rush", "club", "puff", "byte"]) {
      await page.goto("/settings/appearance");
      await page
        .locator(".samples button")
        .filter({ hasText: new RegExp(theme, "i") })
        .click();
      await button(page, "Apply").click();
      await expect(button(page, "Apply")).toBeEnabled();
      await page.goto("/games/chess");
      await button(page, "Play with friends").click();
      await expect(page.locator("html")).toHaveAttribute("data-duo-theme", theme);
      for (const [selector, token] of [
        ["h1", "display"],
        ["p", "body"],
        ["input", "body"],
      ] as const) {
        const element = page.locator(".duo-online " + selector).first();
        const expected = await element.evaluate(
          (el, key) =>
            getComputedStyle(el)
              .getPropertyValue("--wg-font-" + key)
              .split(",")[0]
              ?.replaceAll('"', "")
              .trim(),
          token,
        );
        expect(expected).toBeTruthy();
        expect(await element.evaluate((el) => getComputedStyle(el).fontFamily)).toContain(expected);
      }
    }
  });
}

test("Chess starts while peer negotiation stalls", async ({ page: host, browser }) => {
  const guest = await browser.newPage();
  await host.addInitScript(() => {
    RTCPeerConnection.prototype.setLocalDescription = () => new Promise<void>(() => undefined);
  });
  await enter(host, guest, await create(host));
  await tile(host, "chess").click();
  await startTable(host, guest);
  await guest.close();
});
test("Chess plays and resumes when peer connections are unavailable", async ({
  page: host,
  browser,
}) => {
  const guest = await browser.newPage();
  await host.addInitScript(() => {
    Object.defineProperty(window, "RTCPeerConnection", { value: undefined });
  });
  await guest.route("**/parties/*/ice", (route) => route.fulfill({ status: 503 }));
  await enter(host, guest, await create(host));
  await tile(host, "chess").click();
  await startTable(host, guest);
  await host.getByTestId("chs-key-p1-e2").dispatchEvent("click");
  await host.getByTestId("chs-key-p1-e4").dispatchEvent("click");
  await expect(guest.getByTestId("chs-p2")).toHaveAttribute("data-plies", "2");
  await guest.reload({ waitUntil: "domcontentloaded" });
  await expect(guest.locator(".stage-player[data-away=true] small")).toHaveCount(0);
  await guest.getByTestId("chs-key-p2-e7").dispatchEvent("click");
  await guest.getByTestId("chs-key-p2-e5").dispatchEvent("click");
  await expect(host.getByTestId("chs-p1")).toHaveAttribute("data-plies", "3");
  await guest.close();
});

test("phones can play directly when relay credentials fail", async ({ page: host, browser }) => {
  const guest = await browser.newPage();
  for (const p of [host, guest])
    await p.route("**/parties/*/ice", (route) => route.fulfill({ status: 503 }));
  await enter(host, guest, await create(host));
  await tile(host, "tic-tac-toe").click();
  for (const p of [host, guest]) await button(p, "Ready").click();
  await host.getByTestId("board-p1-tap-0-0").click();
  await expect(guest.getByText("Your turn")).toBeVisible();
  await guest.close();
});
