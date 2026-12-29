import { expect, type Page, test } from "@playwright/test";
import jsQR from "jsqr";
import { automaticResume, chooseAnother } from "./group-helpers";

async function pair(host: Page, guest: Page, game: string, switchTo?: string, developer = false) {
  await host.goto("/");
  await host.locator('[data-game="' + game + '"] button.catalog__open').click();
  await host.getByText("Play with friends").click();
  await host.getByText("Create invite").click();
  await expect(host.getByAltText("Scan to join the room")).toBeVisible();
  const link = await host.getByLabel("Invitation link").inputValue();
  const image = await host.getByAltText("Scan to join the room").evaluate(async (el) => {
    if (!(el instanceof HTMLImageElement)) throw new Error("Missing QR");
    await el.decode();
    const canvas = document.createElement("canvas");
    canvas.width = canvas.height = el.naturalWidth;
    const ctx = canvas.getContext("2d");
    if (!ctx) throw new Error("Canvas unavailable");
    ctx.drawImage(el, 0, 0);
    return {
      size: canvas.width,
      data: Array.from(ctx.getImageData(0, 0, canvas.width, canvas.height).data),
    };
  });
  const code = jsQR(new Uint8ClampedArray(image.data), image.size, image.size);
  expect(code?.data === link && new URL(link).origin === new URL(host.url()).origin).toBe(true);
  if (developer)
    await guest.addInitScript(() => sessionStorage.setItem("duo.developerMode", "true"));
  await guest.goto(link);
  await expect(guest.getByRole("button", { name: "Ask to join" })).toBeVisible();
  expect(new URL(guest.url()).hash).toBe("");
  await guest.getByRole("button", { name: "Ask to join" }).click();
  await host.getByRole("button", { name: "Let them in", exact: true }).click({ timeout: 15000 });
  await host.getByRole("button", { name: /^Play .* · 2 players$/ }).click();
  await expect(guest.getByText("Ready", { exact: true })).toBeVisible({ timeout: 15000 });
  await expect(host.getByText("Ready", { exact: true })).toBeVisible();
  await expect(host.getByTestId("diagnostics")).toHaveCount(0);
  if (developer) await expect(guest.getByTestId("diagnostics")).toContainText("direct");
  else await expect(guest.getByTestId("diagnostics")).toHaveCount(0);
  if (switchTo) {
    await chooseAnother(host);
    await host.locator('[data-game="' + switchTo + '"] button.catalog__open').click();
    await expect(guest.getByRole("heading", { name: "Palm Slap" })).toBeVisible({ timeout: 15000 });
  }
  await host.getByText("Ready", { exact: true }).click();
  await guest.getByText("Ready", { exact: true }).click();
  return link;
}
test("two browsers pair through the local worker", async ({ page, browser }) => {
  const guest = await browser.newPage({ viewport: { width: 360, height: 740 } });
  const link = await pair(page, guest, "tic-tac-toe");
  const late = await browser.newPage();
  await expect(page.getByText("Your turn")).toBeVisible({ timeout: 10000 });
  await late.goto(link);
  await late.getByRole("button", { name: "Ask to join" }).click();
  await expect(page.getByText("1 waiting for the next game")).toBeVisible();
  await expect(page.getByRole("dialog")).toHaveCount(0);
  for (let round = 1; round <= 3; round++) {
    for (const [seat, cell] of (round === 2
      ? [
          ["p2", 3],
          ["p1", 0],
          ["p2", 4],
          ["p1", 1],
          ["p2", 6],
          ["p1", 2],
        ]
      : [
          ["p1", 0],
          ["p2", 3],
          ["p1", 1],
          ["p2", 4],
          ["p1", 2],
        ]) as [string, number][]) {
      const player = seat === "p1" ? page : guest;
      await expect(player.getByText("Your turn")).toBeVisible({ timeout: 10000 });
      await player
        .getByTestId("board-" + seat + "-tap-" + (cell % 3) + "-" + Math.floor(cell / 3))
        .dispatchEvent("click");
    }
    for (const p of [page, guest]) {
      await expect(p.locator(".online-board")).toHaveAttribute("data-score-p1", String(round));
      await expect(p.locator(".online-board")).toHaveAttribute("data-score-p2", "0");
    }
  }
  await page.getByRole("dialog").getByRole("button", { name: "Decline" }).click({ timeout: 9000 });
  await expect(late.getByRole("alert")).toBeVisible();
  await late.close();
  for (const p of [page, guest]) {
    await expect(
      p.locator(".match-overlay").getByText(p === page ? "You win! 3–0" : "Sun wins! 0–3"),
    ).toBeVisible();
    await expect(p.locator(".online-board")).toBeVisible();
    await expect(p.locator("details[data-standings]")).toContainText("1 wins");
    await p.getByText("Rematch").click();
  }
  await expect(guest.locator(".online-board")).toHaveAttribute("data-score-p1", "0");
  await expect(guest.locator(".online-board")).toHaveAttribute("data-score-p2", "0");
  await expect(guest.getByText("Your turn")).toBeVisible();
  for (const [index, cell] of [0, 1, 2, 4, 3, 5, 7, 6, 8].entries()) {
    const [player, seat] = index % 2 ? ([page, "p1"] as const) : ([guest, "p2"] as const);
    await expect(player.getByText("Your turn")).toBeVisible();
    await player
      .getByTestId(`board-${seat}-tap-${cell % 3}-${Math.floor(cell / 3)}`)
      .dispatchEvent("click");
  }
  for (const p of [page, guest]) await expect(p.getByText("Draw round")).toBeVisible();
  await chooseAnother(page);
  await page.locator('[data-game="mancala"] button.catalog__open').click();
  await expect(guest.getByRole("heading", { name: "Mancala" })).toBeVisible();
  await guest.reload();
  await guest.getByRole("button", { name: "Game menu" }).click();
  await expect(guest.locator("details[data-standings]")).toContainText("1 wins", {
    timeout: 18000,
  });
  await guest.close();
});
test("background and resume retain the host board, leaving ends the session", async ({
  page,
  browser,
}) => {
  const guest = await browser.newPage();
  await pair(page, guest, "tic-tac-toe");
  await expect(page.getByText("Your turn")).toBeVisible();
  await page.getByTestId("board-p1-tap-0-0").dispatchEvent("click");
  await expect(guest.getByText("Your turn")).toBeVisible();
  await guest.evaluate(() => {
    Object.defineProperty(document, "hidden", { value: true, configurable: true });
    document.dispatchEvent(new Event("visibilitychange"));
    Object.defineProperty(document, "hidden", { value: false, configurable: true });
    document.dispatchEvent(new Event("visibilitychange"));
  });
  await expect(page.locator(".resume-count")).toBeVisible({ timeout: 15000 });
  await expect(guest.locator(".online-board")).toHaveJSProperty("inert", false, { timeout: 15000 });
  await expect(guest.getByText("Your turn")).toBeVisible();
  await expect(guest.locator(".ttt-mark--p1").first()).toBeVisible();
  await guest.getByRole("button", { name: "Game menu" }).click();
  await guest.getByRole("button", { name: "Leave room", exact: true }).click();
  await expect(page.getByRole("alert")).toContainText("Match ended", { timeout: 15000 });
  await guest.close();
});
async function prepareDisconnect(guest: Page) {
  await guest.addInitScript(() => {
    const original = RTCPeerConnection.prototype.createDataChannel;
    RTCPeerConnection.prototype.createDataChannel = function (label, options) {
      const channel = original.call(this, label, options);
      if (label === "room")
        window.addEventListener("break-test", () => channel.close(), { once: true });
      return channel;
    };
  });
}
async function reconnect(page: Page, guest: Page) {
  await guest.evaluate(() => window.dispatchEvent(new Event("break-test")));
  await automaticResume(page, guest);
}
test("a broken channel renegotiates without losing the match", async ({ page, browser }) => {
  const guest = await browser.newPage();
  await prepareDisconnect(guest);
  await pair(page, guest, "tic-tac-toe");
  await expect(page.getByText("Your turn")).toBeVisible();
  await reconnect(page, guest);
  await expect(page.getByText("Your turn")).toBeVisible();
  await guest.close();
});
test("reaction game reaches a shared live exchange", async ({ page, browser }) => {
  const guest = await browser.newPage();
  await pair(page, guest, "tic-tac-toe", "palm-slap", true);
  for (const p of [page, guest])
    await expect(p.locator('[data-phase="live"]')).toBeVisible({ timeout: 12000 });
  await page.locator(".duo-zone").click();
  for (const p of [page, guest])
    await expect(p.locator('[data-phase="result"]')).toBeVisible({ timeout: 2000 });
  await guest.close();
});
test("both upright hockey seats accept drag and release", async ({ page, browser }) => {
  const guest = await browser.newPage({ viewport: { width: 375, height: 740 } });
  await pair(page, guest, "air-hockey");
  for (const [p, seat] of [
    [guest, "p2"],
    [page, "p1"],
  ] as const) {
    const own = p.getByTestId("paddle-own-" + seat);
    await expect(p.getByTestId("hockey-" + seat)).toHaveAttribute("data-phase", "playing", {
      timeout: 9000,
    });
    const rect = await p.locator(".duo-zone").boundingBox();
    if (!rect) throw new Error("Missing rink");
    await p.mouse.move(rect.x + rect.width * 0.65, rect.y + rect.height * 0.8);
    await p.mouse.down();
    await expect(own).toHaveAttribute("data-held", "true");
    await p.mouse.up();
    await expect(own).toHaveAttribute("data-held", "false");
  }
  await guest.close();
});
test("an invalid link never claims a room and offers a local escape", async ({ page }) => {
  const requests: string[] = [];
  page.on("request", (r) => {
    if (r.url().includes("/api/")) requests.push(r.method());
  });
  await page.goto("/#join=malformed");
  await page.getByText("Join", { exact: true }).click();
  await expect(page.getByRole("alert")).toContainText("Invalid invitation");
  expect(requests).toEqual([]);
  await page.getByText("Back").click();
  await expect(page.getByTestId("brand")).toBeVisible();
});
test("a signaling reconnect leaves healthy gameplay intact", async ({ page, browser }) => {
  const guest = await browser.newPage();
  await guest.addInitScript(() => {
    const Native = window.WebSocket;
    window.WebSocket = class extends Native {
      constructor(url: string | URL, protocols?: string | string[]) {
        super(url, protocols);
        window.addEventListener("socket-drop", () => this.close(), { once: true });
      }
    };
  });
  await pair(page, guest, "tic-tac-toe");
  await guest.evaluate(() => window.dispatchEvent(new Event("socket-drop")));
  await automaticResume(page, guest);
  await expect(page.getByText("Your turn")).toBeVisible({ timeout: 10000 });
  await page.getByTestId("board-p1-tap-1-1").dispatchEvent("click");
  await expect(guest.getByText("Your turn")).toBeVisible();
  await guest.close();
});

for (const [slug, selector] of [
  ["super-tic-tac-toe", '[data-testid^="sttt-cell-"]'],
  ["mancala", '[data-testid^="mancala-tap-"]:enabled'],
  ["dots-and-boxes", '[data-testid^="dab-pick-"]'],
  ["bubble-nim", ".bn__btn"],
  ["four-in-a-row", ".fiar__col:enabled"],
  ["reversi", '[aria-label$="playable"]'],
] as const) {
  test(slug + " alternates moves on two phones", async ({ page, browser }) => {
    const guest = await browser.newPage({ viewport: { width: 360, height: 740 } });
    await prepareDisconnect(guest);
    await pair(page, guest, slug);
    const prompt = "Your turn";
    for (const player of [page, guest]) {
      await expect(player.getByText(prompt)).toBeVisible({ timeout: 10000 });
      if (player === guest) {
        await reconnect(page, guest);
        await expect(guest.getByText(prompt)).toBeVisible();
      }
      await player.locator(selector).first().dispatchEvent("click");
      await expect(player.getByText("Their turn")).toBeVisible();
    }
    await expect(page.getByText(prompt)).toBeVisible();
    await guest.close();
  });
}

test("unreadable room responses show a friendly recovery message", async ({ page }) => {
  await page.route("**/api/duo/v2/parties?offer=*", (route) =>
    route.fulfill({ json: { unexpected: "internal" } }),
  );
  await page.goto("/");
  await page.locator('[data-game="tic-tac-toe"] button.catalog__open').click();
  await page.getByText("Play with friends").click();
  await page.getByText("Create invite").click();
  await expect(page.getByRole("alert")).toHaveText("Couldn’t open the room. Try a new code.");
});

test("the board stays visible and safe through a reconnect timeout", {
  tag: "@fresh-worker",
}, async ({ page, browser }) => {
  const guest = await browser.newPage();
  await prepareDisconnect(guest);
  await pair(page, guest, "tic-tac-toe");
  await expect(page.getByText("Your turn")).toBeVisible();
  await page.evaluate(() => {
    RTCPeerConnection.prototype.setLocalDescription = () => new Promise<void>(() => undefined);
  });
  await guest.evaluate(() => window.dispatchEvent(new Event("break-test")));
  const notice = page.locator(".stage-player[data-away=true] small");
  await expect(notice).toContainText("Reconnecting");
  await expect(notice).toHaveCSS("pointer-events", "none");
  await expect(page.locator(".online-board")).toHaveJSProperty("inert", true);
  await expect(page.getByRole("button", { name: "Game menu" })).toBeEnabled();
  await page.evaluate(() => {
    const now = performance.now.bind(performance);
    performance.now = () => now() + 301000;
  });
  await expect(page.getByRole("alert")).toContainText("disconnected");
  await expect(page.getByRole("button", { name: "Retry connection" })).toBeEnabled();
  await expect(page.locator(".online-board")).toBeVisible();
  await page.getByRole("button", { name: "Choose another game", exact: true }).click();
  await page.getByRole("button", { name: "Invite another player", exact: true }).click();
  await expect(page.getByLabel("Invitation link")).toBeVisible();
  await guest.close();
});
