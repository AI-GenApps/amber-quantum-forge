import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { chromium } from "@playwright/test";

const { origin } = JSON.parse(readFileSync("dist/mobile.json", "utf8"));
assert(origin && origin === process.argv[2], "Pass the expected connected build origin");
const relay = process.env.DUO_FORCE_RELAY === "1";
const seats = Number(process.env.DUO_SEATS ?? 2);
assert(Number.isInteger(seats) && seats >= 2 && seats <= 5);
const local = "https://thumbfoolery.localhost";
const browser = await chromium.launch();
const button = (p, name) => p.getByRole("button", { name, exact: true });
async function device(mobile) {
  const p = await browser.newPage({ viewport: { width: 390, height: 844 } });
  p.setDefaultTimeout(25000);
  if (relay)
    await p.addInitScript(() => {
      window.RTCPeerConnection = class extends RTCPeerConnection {
        constructor(options) {
          super({ ...options, iceTransportPolicy: "relay" });
        }
      };
    });
  if (mobile) {
    await p.route(local + "/**", (route) => {
      const path = new URL(route.request().url()).pathname;
      return route.fulfill({
        path: resolve("dist/" + (path === "/" ? "index.html" : path.slice(1))),
      });
    });
  }
  return p;
}
async function run(mobileHost, party) {
  const host = await device(mobileHost);
  const pages = [host];
  await host.goto(mobileHost ? local : origin);
  if (mobileHost) await button(host, "Skip").click();
  await host
    .locator(
      '[data-game="' + (party ? "snakes-ladders" : "tic-tac-toe") + '"] button.catalog__open',
    )
    .click();
  await button(host, "Play with friends").click();
  await button(host, "Create invite").click();
  const link = await host.getByLabel("Invitation link").inputValue();
  const url = new URL(link);
  assert(
    url.origin === origin &&
      url.pathname === "/join" &&
      !url.search &&
      url.hash.startsWith("#party="),
  );
  for (let i = 1; i < (party ? seats : 2); i++) {
    const mobile = i % 2 === 1 ? !mobileHost : mobileHost;
    const guest = await device(mobile);
    pages.push(guest);
    if (!mobile) {
      await guest.goto(link);
    } else {
      await guest.goto(local);
      await button(guest, "I have an invitation").click();
      await guest.getByLabel("Paste invitation link").fill(link);
      await button(guest, "Join room").click();
    }
    await button(guest, "Ask to join").click();
    assert(!new URL(guest.url()).hash);
    await button(host, "Let them in").click();
    await guest.locator("[data-seat]").nth(i).waitFor();
  }
  if (party) {
    await Promise.all(
      pages.map(async (p) => {
        await p
          .locator("[data-seat]")
          .nth(seats - 1)
          .waitFor();
        await button(p, "Ready").click();
      }),
    );
    await button(host, "Start game").click();
    await button(host, "Roll").click();
    await Promise.all(pages.map((p) => p.locator('.party-grid[data-move="1"]').waitFor()));
  } else {
    await host.getByRole("button", { name: /^Play .* · 2 players$/ }).click();
    for (const p of pages) await button(p, "Ready").click();
    await host.getByText("Your turn").waitFor();
    await host.getByTestId("board-p1-tap-0-0").dispatchEvent("click");
    await pages[1].getByText("Your turn").waitFor();
  }
  for (const p of pages) assert.equal(await p.getByTestId("diagnostics").count(), 0);
  console.log(
    relay ? "TURN only" : "Automatic",
    party ? "Party of " + seats : "Tic Tac Toe",
    mobileHost ? "mobile host" : "web host",
    "passed",
  );
  await Promise.all(pages.map((p) => p.context().close()));
}
async function mixedCatalog() {
  const web = await device(false);
  const mobile = await device(true);
  await web.goto(origin);
  await web.getByRole("button", { name: /One Phone/ }).click();
  await button(web, "Create room · 2–5 players").click();
  await button(web, "Create invite").click();
  const link = await web.getByLabel("Invitation link").inputValue();
  await mobile.goto(local);
  await button(mobile, "I have an invitation").click();
  await mobile.getByLabel("Paste invitation link").fill(link);
  await button(mobile, "Join room").click();
  await button(mobile, "Ask to join").click();
  await button(web, "Let them in").click();
  await web.getByText("104 games for 2").waitFor();
  await mobile.getByText("103 games for 2").waitFor();
  assert.equal(await mobile.locator('[data-game="poker"]').count(), 0);
  await web.locator('[data-game="poker"] button.catalog__open').click();
  await mobile.getByText(/This game is unavailable/).waitFor();
  assert.equal(await button(mobile, "Ready").count(), 0);
  await button(web, "Game menu").click();
  await button(web, "Choose another game").click();
  await mobile.getByText("103 games for 2").waitFor();
  await web.locator('[data-game="pair-flip"] button.catalog__open').click();
  for (const p of [web, mobile]) await button(p, "Ready").click();
  for (const p of [web, mobile])
    await p.locator('[data-game-id="pair-flip"] [data-turn]').waitFor();
  console.log("Mixed catalog held Poker, then started Pair Flip in the same room");
  await Promise.all([web.context().close(), mobile.context().close()]);
}

try {
  await mixedCatalog();
  for (const party of [false, true]) for (const host of [true, false]) await run(host, party);
} catch (e) {
  console.error(String(e).split("\n")[0].replace(/#.*/, ""));
  process.exitCode = 1;
} finally {
  await browser.close();
}
