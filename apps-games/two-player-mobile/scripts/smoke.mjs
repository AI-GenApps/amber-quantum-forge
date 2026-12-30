import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { chromium } from "@playwright/test";

const manifest = JSON.parse(readFileSync("dist/mobile.json", "utf8"));
const browser = await chromium.launch();
try {
  for (const reducedMotion of ["reduce", "no-preference"]) {
    const page = await browser.newPage({
      viewport: {
        width: reducedMotion === "reduce" ? 320 : 390,
        height: reducedMotion === "reduce" ? 568 : 844,
      },
      reducedMotion,
    });
    page.setDefaultTimeout(5000);
    const errors = [];
    page.on("pageerror", (e) => errors.push(e.message));
    await page.route("**/*", (route) => {
      const url = new URL(route.request().url());
      if (url.origin !== "https://thumbfoolery.localhost") {
        errors.push(url.origin);
        return route.abort();
      }
      return route.fulfill({
        path: resolve("dist/" + (url.pathname === "/" ? "index.html" : url.pathname.slice(1))),
      });
    });
    await page.addInitScript(() => {
      window.cameraRequests = 0;
      navigator.mediaDevices.getUserMedia = async () => {
        window.cameraRequests++;
        throw new DOMException("Access denied", "NotAllowedError");
      };
    });
    await page.goto("https://thumbfoolery.localhost/");
    const button = (name) => page.getByRole("button", { name }).first().click();
    await page.getByText(manifest.games.length + " games", { exact: false }).waitFor();
    if (process.env.CAPTURE)
      await page.screenshot({
        path: process.env.CAPTURE + "/" + manifest.mode + "-" + reducedMotion + ".png",
        animations: "disabled",
      });
    await button("Let’s play");
    if (reducedMotion === "reduce") await button("Just me");
    await button("Continue");
    await page.reload();
    await button("Start Tic Tac Toe");
    await page.waitForSelector('[data-screen="play"]:not(.duo-loading)');
    await page.evaluate(() => localStorage.removeItem("thumb.match"));
    await page.reload();
    await page.getByTestId("open-settings").click();
    await page.getByText("Replay welcome").waitFor();
    await page.getByTestId("tab-favourites").click();
    await page.getByTestId("tab-games").click();
    await page.waitForTimeout(380);
    assert.equal(await page.locator(".wg-screen").count(), 1);
    assert.equal(await page.locator(".dock [aria-current]").textContent(), "Games");
    await page.getByTestId("open-settings").click();
    await button("Replay welcome");
    await button("Skip");
    await page.getByTestId("dock").waitFor();
    assert.equal(await page.evaluate(() => window.cameraRequests), 0);
    if (manifest.origin) {
      await button(/One Phone/);
      await button("Scan QR code");
      await page.getByText(/Camera blocked/).waitFor();
      await button("Paste a link");
      assert.equal(await page.evaluate(() => window.cameraRequests), 1);
      const paste = page.getByLabel("Paste invitation link");
      const release = JSON.parse(readFileSync("release.json", "utf8"));
      const other = manifest.mode === "production" ? release.staging : release.legacy;
      await paste.fill(other + "/join#party=" + "a".repeat(64) + "." + "b".repeat(64));
      await button("Join room");
      await page.getByText(/This invitation is for/).waitFor();
      await paste.fill("https://wrong.example/join#join=invalid");
      await button("Join room");
      await page.getByText(/Paste a game invitation from this site/).waitFor();
      await paste.fill(manifest.origin + "/join#join=" + "a".repeat(64) + "." + "b".repeat(64));
      await button("Join room");
      await page.getByRole("button", { name: "Join", exact: true }).waitFor();
    }
    assert.deepEqual(errors, []);
    await page.close();
  }
  console.log(
    "Passed",
    manifest.mode,
    "welcome, interruption, bot, friend, tabs, replay, skip and network checks",
  );
} finally {
  await browser.close();
}

await import("./recovery.mjs");
await import("./launch.mjs");
