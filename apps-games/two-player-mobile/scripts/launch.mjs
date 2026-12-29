import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { chromium, expect } from "@playwright/test";

const local = "https://thumbfoolery.localhost";
const { origin } = JSON.parse(readFileSync("dist/mobile.json", "utf8"));
const release = JSON.parse(readFileSync("release.json", "utf8"));
const browser = await chromium.launch();
try {
  for (const cold of [true, false]) {
    const page = await browser.newPage({ viewport: { width: 375, height: 790 } });
    page.setDefaultTimeout(7500);
    const errors = [];
    let checks = 0;
    let summaries = 0;
    let releaseFirst;
    const delayed = new Promise((resolve) => {
      releaseFirst = resolve;
    });
    page.on("websocket", () => errors.push("unexpected socket"));
    page.on("pageerror", (error) => errors.push(error.name));
    await page.route("**/*", async (route) => {
      const url = new URL(route.request().url());
      if (url.origin === origin && url.pathname === "/api/duo/mobile") {
        checks++;
        return route.fulfill({ json: { minimumVersion: cold ? "2.0.0" : null } });
      }
      if (!cold && url.origin === origin && url.pathname.endsWith("/summary")) {
        summaries++;
        if (summaries === 1) await delayed;
        return route.fulfill({
          json: { version: "party-999", adapter: 1, game: "snakes-ladders" },
        });
      }
      if (url.origin !== local) {
        errors.push(url.origin);
        return route.abort();
      }
      return route.fulfill({
        path: resolve("dist/" + (url.pathname === "/" ? "index.html" : url.pathname.slice(1))),
      });
    });
    await page.addInitScript(
      ({ origin, cold }) => {
        const token = "a".repeat(64) + "." + "b".repeat(64);
        const url = origin + "/join#party=" + token;
        const listeners = {};
        window.androidBridge = {};
        window.fire = (event, payload) => listeners[event]?.(payload);
        window.invite = () => window.fire("appUrlOpen", { url });
        window.Capacitor = {
          PluginHeaders: [
            "App",
            "LocalNotifications",
            "ScreenOrientation",
            "StatusBar",
            "Preferences",
            "Haptics",
          ].map((name) => ({
            name,
            methods: [
              { name: "addListener" },
              { name: "removeListener" },
              ...[
                "getLaunchUrl",
                "get",
                "set",
                "lock",
                "setStyle",
                "setBackgroundColor",
                "setOverlaysWebView",
                "selectionStart",
                "impact",
                "notification",
                "requestPermissions",
              ].map((name) => ({ name, rtype: "promise" })),
            ],
          })),
          nativeCallback(_plugin, method, options, callback) {
            if (method === "addListener") listeners[options.eventName] = callback;
            return options.eventName;
          },
          async nativePromise(_plugin, method) {
            if (method === "requestPermissions") window.prompted = true;
            if (method === "getLaunchUrl" && cold) return { url };
            if (method === "get") return { value: null };
            return {};
          },
        };
      },
      { origin: cold && origin === release.production ? release.legacy : origin, cold },
    );
    await page.goto(local);
    const button = (name) => page.getByRole("button", { name, exact: true });
    if (!cold || !origin) {
      await button("Skip").waitFor();
      await button("Let’s play →").click();
      await button("Continue →").click();
      if (origin) {
        await page.evaluate(() =>
          window.fire("appUrlOpen", { url: "https://bad.example/join#party=bad" }),
        );
        await button("Start Tic Tac Toe →").waitFor();
      }
      await button("Start Tic Tac Toe →").click();
      await page.getByTestId("match").waitFor();
      if (origin) await page.evaluate(() => window.invite());
      else
        await page.evaluate(() =>
          window.fire("localNotificationActionPerformed", {
            notification: { id: 4207, extra: { slug: "chess" } },
          }),
        );
      await page.waitForTimeout(100);
      await expect(page.getByTestId("match")).toBeVisible();
      await page.getByTestId("exit-tab").dispatchEvent("pointerdown");
    }
    if (origin) {
      await button("Ask to join").waitFor();
      await page.evaluate(() => window.invite());
      await expect(button("Ask to join")).toHaveCount(1);
      expect(new URL(page.url()).hash).toBe("");
      await button("Ask to join").click();
      let token = "a".repeat(64) + "." + "b".repeat(64);
      if (!cold) {
        await expect.poll(() => summaries).toBe(1);
        await button("Back").click();
        await page.getByTestId("dock").waitFor();
        token = "c".repeat(64) + "." + "d".repeat(64);
        await page.evaluate(
          (url) => window.fire("appUrlOpen", { url }),
          origin + "/join#party=" + token,
        );
        await button("Ask to join").waitFor();
        const completed = page.waitForEvent("requestfinished", (req) =>
          req.url().endsWith("/summary"),
        );
        releaseFirst();
        await completed;
        await page.evaluate(
          () =>
            new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve))),
        );
        await expect(button("Ask to join")).toBeVisible();
        await expect(page.getByRole("dialog")).toHaveCount(0);
        await button("Ask to join").click();
      }
      await expect(page.getByText("Update the app to join this room")).toBeVisible();
      const fallback = page.getByRole("link", { name: "Open in browser" });
      await expect(fallback).toHaveAttribute("href", origin + "/#party=" + token);
      await button("Close").click();
      await page.getByTestId("dock").waitFor();
      expect(checks).toBe(cold ? 1 : 2);
      expect(summaries).toBe(cold ? 0 : 2);
      const other = origin === release.production ? release.staging : release.production;
      await page.evaluate(
        (host) =>
          window.fire("appUrlOpen", {
            url: host + "/join#party=" + "a".repeat(64) + "." + "b".repeat(64),
          }),
        other,
      );
      await expect(page.getByText(/This invitation is for/)).toBeVisible();
      await button("Close").click();
    } else await expect(page.getByTestId("pregame-title")).toHaveText("Chess");
    expect(await page.evaluate(() => !!window.prompted)).toBe(false);
    expect(errors).toEqual([]);
    await page.close();
    if (!origin) break;
  }
  console.log(
    "Passed simulated launch, active match protection, deferred navigation and permission checks",
  );
} finally {
  await browser.close();
}
