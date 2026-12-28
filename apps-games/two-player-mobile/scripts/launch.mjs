import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { chromium, expect } from "@playwright/test";

const local = "https://thumbfoolery.localhost";
const { origin } = JSON.parse(readFileSync("dist/mobile.json", "utf8"));
const browser = await chromium.launch();
try {
  for (const cold of [true, false]) {
    const page = await browser.newPage({ viewport: { width: 375, height: 790 } });
    page.setDefaultTimeout(7500);
    const errors = [];
    page.on("pageerror", (error) => errors.push(error.name));
    await page.route("**/*", (route) => {
      const url = new URL(route.request().url());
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
      { origin, cold },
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
