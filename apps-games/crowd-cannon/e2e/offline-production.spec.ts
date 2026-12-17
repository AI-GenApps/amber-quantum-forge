import { expect, type Page, test } from "@playwright/test";
import { seedProfile, seedStorage } from "./helpers";

/** The production build with its service worker (a `vite preview` of a real build, not the dev server). */
const PROD_URL = "http://127.0.0.1:4038";

test.use({ baseURL: PROD_URL });

/** Every element that paints an image: whether each of those images loads right now. */
const paintedImages = (page: Page): Promise<{ count: number; failed: string[] }> =>
  page.evaluate(async () => {
    const urls = new Set<string>();
    for (const element of document.querySelectorAll("*")) {
      const match = getComputedStyle(element).backgroundImage.match(/url\("?([^")]+)"?\)/);
      if (match?.[1]) urls.add(new URL(match[1], location.href).href);
    }
    const failed: string[] = [];
    await Promise.all(
      [...urls].map(
        (url) =>
          new Promise<void>((resolve) => {
            const image = new Image();
            image.onload = () => resolve();
            image.onerror = () => {
              failed.push(url);
              resolve();
            };
            image.src = url;
          }),
      ),
    );
    return { count: urls.size, failed };
  });

test("after one visit the production build reloads and plays with no network, art included", async ({
  page,
  context,
}) => {
  const bad: string[] = [];
  page.on("response", (response) => {
    if (response.status() >= 400) bad.push(`${response.status()} ${response.url()}`);
  });
  const failed: string[] = [];
  page.on("requestfailed", (request) => failed.push(request.url()));
  await seedStorage(page, seedProfile({ cleared: 20, onboarded: true, progress: { coins: 400 } }));

  // First visit, connected: the worker installs and takes over, cache holds every file of the build.
  await page.goto("/");
  await expect(page.locator("[data-screen='home']")).toBeVisible();
  await expect
    .poll(
      () =>
        page.evaluate(async () => {
          await navigator.serviceWorker.ready;
          return navigator.serviceWorker.controller !== null;
        }),
      { timeout: 30_000 },
    )
    .toBe(true);
  const listed = await page.evaluate(async () => {
    const source = await (await fetch("/sw.js")).text();
    const urls = JSON.parse(/const PRECACHE = (\[.*\]);/.exec(source)?.[1] ?? "[]") as string[];
    const names = (await caches.keys()).filter((name) => name.startsWith("glimmerhorn-"));
    const cache = await caches.open(names[0] ?? "none");
    const cached = (await cache.keys()).map((request) => new URL(request.url).pathname);
    return { urls, cached, caches: names.length };
  });
  expect(listed.caches).toBe(1);
  expect(listed.urls.length).toBeGreaterThan(20);
  expect(listed.urls.some((url) => url.endsWith(".webp"))).toBe(true);
  expect(listed.urls).toContain("/favicon.png");
  expect([...listed.cached].sort()).toEqual([...listed.urls].sort());
  // A clean boot: no failed request and no 404 (the favicon used to be one).
  expect(bad).toEqual([]);
  expect(failed).toEqual([]);

  // Disconnect, then reload: the page comes back from the cache, with its artwork.
  await context.setOffline(true);
  await page.reload();
  await expect(page.locator("[data-screen='home']")).toBeVisible();
  const home = await paintedImages(page);
  expect(home.count).toBeGreaterThan(0);
  expect(home.failed).toEqual([]);

  // Every menu keeps its art offline: map worlds, champions, upgrades, base.
  await page.getByRole("button", { name: /^Play/ }).click();
  await expect(page.locator("[data-screen='map']")).toBeVisible();
  const map = await paintedImages(page);
  expect(map.count).toBeGreaterThan(0);
  expect(map.failed).toEqual([]);
  await page.getByRole("button", { name: "Back" }).click();
  for (const [open, screen] of [
    ["Champions", "champions"],
    ["Upgrades", "shop"],
    ["Lantern Isle", "base"],
  ] as const) {
    await page.getByRole("button", { name: open }).click();
    await expect(page.locator(`[data-screen='${screen}']`)).toBeVisible();
    const sprites = await page.evaluate(
      () => document.querySelectorAll(".cc-sprite:not(.cc-sprite--fallback)").length,
    );
    expect(sprites, screen).toBeGreaterThan(0);
    const painted = await paintedImages(page);
    expect(painted.failed, screen).toEqual([]);
    await page.getByRole("button", { name: "Back" }).click();
  }

  // The arena starts and draws offline.
  await page.getByRole("button", { name: /^Play/ }).click();
  await page.locator("[data-level='1']").click();
  await page.getByRole("button", { name: "Start" }).click();
  await expect(page.locator("[data-arena='ready']")).toBeVisible();

  // And a second reload while still offline.
  await page.reload();
  await expect(page.locator("[data-screen='home']")).toBeVisible();
  expect(failed).toEqual([]);
});

test("a build without the worker would fail this: a fresh context offline cannot open the page", async ({
  browser,
}) => {
  // Control: with no worker installed yet (a new context) the network is what serves the page, so it
  // cannot load offline. This is the failure the QA pass saw, and why the first test must install it.
  const context = await browser.newContext({ baseURL: PROD_URL, offline: true });
  const page = await context.newPage();
  await expect(page.goto("/")).rejects.toThrow();
  await context.close();
});
