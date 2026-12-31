import { expect, type Page, test } from "@playwright/test";
import { players } from "@repo/duo-protocol/party";
import jsQR from "jsqr";
import { create, enter, tile } from "./group-helpers";

test.skip(process.env.DUO_PARTY_TEST !== "1", "Requires the opt-in party build");
const button = (p: Page, name: string) => p.getByRole("button", { name, exact: true });
async function appearance(p: Page, index: number) {
  if (process.env.THEME_ROOMS !== "1") return;
  const id = ["pop", "byte", "club", "puff", "rush"][index];
  await p.goto("/settings/appearance");
  await p
    .locator(".samples button")
    .filter({ hasText: new RegExp(String(id), "i") })
    .click();
  await button(p, "Apply").click();
  await expect(p.locator("html")).toHaveAttribute("data-duo-theme", String(id));
  await expect(button(p, "Apply")).toBeEnabled();
}
async function relay(p: Page) {
  const credential = process.env.RELAY_SECRET;
  if (!credential && process.env.DUO_FORCE_RELAY !== "1") return;
  await p.addInitScript(() => {
    window.RTCPeerConnection = class extends RTCPeerConnection {
      constructor(options?: RTCConfiguration) {
        super({ ...options, iceTransportPolicy: "relay" });
      }
    };
  });
  if (credential)
    await p.route("**/api/duo/v2/parties/*/ice", (route) =>
      route.fulfill({
        json: {
          iceServers: [
            { urls: ["turn:127.0.0.1:13478?transport=udp"], username: "duo", credential },
          ],
        },
      }),
    );
}
async function open(p: Page) {
  await p.goto("/");
  await p.locator('[data-game="snakes-ladders"] button.catalog__open').click();
  await button(p, "Play with friends").click();
}
async function start(pages: Page[], vote: string) {
  await Promise.all(pages.map((p) => button(p, vote).click({ timeout: 15000 })));
  await button(pages[0]!, "Start game").click({ timeout: 5000 });
  await Promise.all(pages.map((p) => expect(p.locator(".party-grid")).toBeVisible()));
  await Promise.all(pages.map((p) => expect(p.locator("[data-live=true]")).toBeVisible()));
}
for (const size of [5, 2, 3, 4]) {
  test(
    "party of " + size + " pairs through one QR, plays and rematches",
    async ({ page: host, browser }) => {
      test.setTimeout(120000);
      host.setDefaultTimeout(7500);
      await relay(host);
      await appearance(host, 0);
      await open(host);
      await button(host, "Create invite").click();
      const link = await host.getByLabel("Invitation link").inputValue({ timeout: 7000 });
      const image = await host.getByAltText(/Scan to join/).evaluate(async (el) => {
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

      const pages = [host];
      for (let i = 1; i < size; i++) {
        const guest = await browser.newPage({ viewport: { width: 360, height: 740 } });
        pages.push(guest);
        guest.setDefaultTimeout(7500);
        await relay(guest);
        await appearance(guest, i);
        await guest.goto(link);
        await button(guest, "Ask to join").click();
        expect(new URL(guest.url()).hash).toBe("");
        const message = await guest
          .getByRole("status")
          .filter({ hasText: "Tell the host" })
          .innerText({ timeout: 6000 });
        await expect(host.getByText(message.slice(-4), { exact: true })).toBeVisible();
        await button(host, "Let them in").click();
        await expect(guest.locator("[data-seat]")).toHaveCount(i + 1);
      }
      for (const p of pages) {
        await expect(p.locator("[data-seat]")).toHaveCount(size);
        await expect(p.getByTestId("diagnostics")).toHaveCount(0);
      }
      await start(pages, "Ready");
      if (size === 5) {
        await button(host, "Roll").click();
        const guest = pages[1]!;
        await expect(guest.locator(".party-grid")).toHaveAttribute("data-move", "1");
        await guest.reload();
        await expect(host.locator(".resume-count")).toBeVisible({ timeout: 15000 });
        await expect(button(guest, "Roll")).toBeEnabled({ timeout: 15000 });
        await expect(guest.locator(".party-grid")).toHaveAttribute("data-move", "1");
        await host.reload();
        await expect(guest.locator(".resume-count")).toBeVisible({ timeout: 15000 });
        await expect(button(guest, "Roll")).toBeEnabled({ timeout: 15000 });
        await expect(guest.locator(".party-grid")).toHaveAttribute("data-move", "1");
      }
      for (let i = size === 5 ? 1 : 0; i < 2000; i++) {
        const player = pages[i % size]!;
        await player.waitForFunction(
          (move) =>
            document.querySelector(".party-grid")?.getAttribute("data-move") === String(move),
          i,
          { timeout: 5000 },
        );
        const result = player.locator(".match-overlay > strong").filter({ hasText: /wins?!/ });
        const roll = button(player, "Roll");
        await expect(roll.or(result)).toBeVisible({ timeout: 3000 });
        if (await result.isVisible()) break;
        await roll.click({ timeout: 3000 });
      }
      const results = await Promise.all(
        pages.map((p) => p.locator(".match-overlay > strong").innerText({ timeout: 5000 })),
      );
      const winner = results.indexOf("You win!");
      expect(winner).toBeGreaterThanOrEqual(0);
      for (const [index, result] of results.entries())
        expect(result).toBe(index === winner ? "You win!" : players[winner]?.slice(2) + " wins!");
      for (const p of pages) {
        await p.getByText("Room scores", { exact: true }).click();
        await expect(p.getByText(/1 wins/)).toHaveCount(1);
      }
      await start(pages, "Play again");
      await expect(button(pages[1]!, "Roll")).toBeEnabled();
      host.once("dialog", (dialog) => dialog.accept());
      await button(host, "Game menu").click();
      const saved = test.info().project.name === "party-4";
      if (saved) await button(host, "Room settings").click();
      await button(host, saved ? "Delete room" : "Close room").click();
      for (const p of pages.slice(1)) {
        await expect(p.getByRole("alert")).toContainText(
          saved ? "expired or been deleted" : "Host left",
        );
        await expect(p.getByText(/Kept until/)).toHaveCount(0);
        await p.close();
      }
    },
  );
}

test("the reloaded host can change games while new script downloads stall", async ({
  page: host,
  browser,
}) => {
  const guest = await browser.newPage();
  await enter(host, guest, await create(host));
  await tile(host, "tic-tac-toe").click();
  for (const p of [host, guest]) await button(p, "Ready").click();
  await expect(host.getByText("Your turn")).toBeVisible();
  await host.reload();
  await expect(host.getByText("Your turn")).toBeVisible({ timeout: 15000 });
  let release!: () => void;
  const downloads = new Promise<void>((resolve) => {
    release = resolve;
  });
  await host.route("**/*.js", async (route) => {
    await downloads;
    await route.continue();
  });
  try {
    await button(host, "Game menu").click();
    await expect(button(guest, "Resume")).toBeVisible();
    await button(host, "Change game").click();
    await expect(button(host, "Keep playing")).toBeVisible();
  } finally {
    release();
    await guest.close();
  }
});
