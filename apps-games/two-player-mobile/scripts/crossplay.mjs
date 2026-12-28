import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { chromium } from "@playwright/test";

const { origin } = JSON.parse(readFileSync("dist/mobile.json", "utf8"));
assert(origin && origin === process.argv[2], "Pass the expected connected build origin");
const local = "https://thumbfoolery.localhost";
const browser = await chromium.launch();
const button = (p, name) => p.getByRole("button", { name, exact: true });
async function device(mobile) {
  const p = await browser.newPage({ viewport: { width: 390, height: 844 } });
  p.setDefaultTimeout(18000);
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
  const guest = await device(!mobileHost);
  await host.goto(mobileHost ? local : origin);
  if (mobileHost) await button(host, "Skip").click();
  await host
    .locator(
      '[data-game="' + (party ? "snakes-ladders" : "tic-tac-toe") + '"] button.catalog__open',
    )
    .click();
  await button(host, party ? "Play with friends" : "Play on two phones").click();
  await button(host, "Create invite").click();
  const link = await host.getByLabel("Invitation link").inputValue();
  const url = new URL(link);
  assert(
    url.origin === origin &&
      url.pathname === "/join" &&
      !url.search &&
      url.hash.startsWith(party ? "#party=" : "#join="),
  );
  if (mobileHost) {
    await guest.goto(link);
  } else {
    await guest.goto(local);
    await button(guest, "I have an invitation").click();
    await guest.getByLabel("Paste invitation link").fill(link);
    await button(guest, "Join room").click();
  }
  await button(guest, party ? "Ask to join" : "Join").click();
  assert(!new URL(guest.url()).hash);
  if (party) {
    await button(host, "Approve").click();
    for (const p of [host, guest]) await p.locator("[data-seat]").nth(1).waitFor();
  } else {
    for (const p of [host, guest]) await button(p, "Ready").click();
    await host.getByText("Your turn").waitFor();
    await host.getByTestId("board-p1-tap-0-0").dispatchEvent("click");
    await guest.getByText("Your turn").waitFor();
  }
  for (const p of [host, guest]) assert.equal(await p.getByTestId("diagnostics").count(), 0);
  console.log(party ? "Party" : "Quick pair", mobileHost ? "mobile host" : "web host", "passed");
  await guest.context().close();
  await host.context().close();
}
try {
  for (const party of [false, true]) for (const host of [true, false]) await run(host, party);
} catch (e) {
  console.error(String(e).split("\n")[0].replace(/#.*/, ""));
  process.exitCode = 1;
} finally {
  await browser.close();
}
