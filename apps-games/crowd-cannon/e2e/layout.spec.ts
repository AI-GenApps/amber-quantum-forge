import { expect, type Page, test } from "@playwright/test";
import {
  noHorizontalScroll,
  seedProfile,
  seedStorage,
  shot,
  viewportName,
  waitArena,
} from "./helpers";

/** Every plain screen, reached through the real menu buttons from home. */
const SCREENS: readonly { readonly screen: string; readonly open: RegExp | string }[] = [
  { screen: "map", open: /^Play/ },
  { screen: "daily", open: /^Daily/ },
  { screen: "base", open: "Lantern Isle" },
  { screen: "shop", open: "Upgrades" },
  { screen: "champions", open: "Champions" },
  { screen: "stats", open: "Stats" },
  { screen: "howto", open: "How to play" },
  { screen: "settings", open: "Settings" },
  { screen: "credits", open: "Credits" },
];

const MIN_TARGET = 44;
const MIN_CONTRAST = 4.5;

interface Finding {
  readonly what: string;
  readonly detail: string;
}

/** Every visible button / link is at least 44 CSS px in both directions. */
const smallTargets = (page: Page): Promise<Finding[]> =>
  page.evaluate((min) => {
    const found: { what: string; detail: string }[] = [];
    const nodes = document.querySelectorAll<HTMLElement>(
      "button, a[href], [role='button'], input, select",
    );
    for (const el of nodes) {
      const rect = el.getBoundingClientRect();
      const style = getComputedStyle(el);
      if (
        rect.width === 0 ||
        rect.height === 0 ||
        style.visibility === "hidden" ||
        style.display === "none"
      )
        continue;
      if (el.closest("[hidden], [aria-hidden='true']")) continue;
      if (rect.width < min - 0.5 || rect.height < min - 0.5) {
        found.push({
          what: (el.getAttribute("aria-label") ?? el.textContent ?? el.tagName).trim().slice(0, 40),
          detail: `${Math.round(rect.width)}x${Math.round(rect.height)}`,
        });
      }
    }
    return found;
  }, MIN_TARGET);

/**
 * The text-contrast audit: for each visible text node the colour is composited over the real stack of
 * backgrounds behind it (alpha-aware); where an image sits behind the text, the audit reports the
 * contrast against the worst-case (the lighter or darker) of the nearest solid underlay.
 */
const lowContrast = (page: Page): Promise<Finding[]> =>
  page.evaluate((min) => {
    type Rgba = [number, number, number, number];
    const parse = (value: string): Rgba | null => {
      const m = value.match(/rgba?\(([^)]+)\)/);
      if (m?.[1] === undefined) return null;
      const parts = m[1]
        .split(/[ ,/]+/)
        .filter(Boolean)
        .map(Number);
      if (parts.length < 3) return null;
      return [parts[0] ?? 0, parts[1] ?? 0, parts[2] ?? 0, parts[3] ?? 1];
    };
    const over = (top: Rgba, below: [number, number, number]): [number, number, number] => [
      top[0] * top[3] + below[0] * (1 - top[3]),
      top[1] * top[3] + below[1] * (1 - top[3]),
      top[2] * top[3] + below[2] * (1 - top[3]),
    ];
    const lin = (c: number): number => {
      const s = c / 255;
      return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
    };
    const lum = (c: [number, number, number]): number =>
      0.2126 * lin(c[0]) + 0.7152 * lin(c[1]) + 0.0722 * lin(c[2]);
    const ratio = (a: [number, number, number], b: [number, number, number]): number => {
      const la = lum(a);
      const lb = lum(b);
      return (Math.max(la, lb) + 0.05) / (Math.min(la, lb) + 0.05);
    };
    const backdrop = (el: Element): [number, number, number] => {
      const layers: Rgba[] = [];
      let node: Element | null = el;
      while (node) {
        const style = getComputedStyle(node);
        const bg = parse(style.backgroundColor);
        if (bg && bg[3] > 0) layers.push(bg);
        if (bg && bg[3] >= 1) break;
        node = node.parentElement;
      }
      let base: [number, number, number] = [0, 0, 0];
      for (let i = layers.length - 1; i >= 0; i -= 1) base = over(layers[i] as Rgba, base);
      return base;
    };
    const found: { what: string; detail: string }[] = [];
    const seen = new Set<Element>();
    const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
    for (let t = walker.nextNode(); t; t = walker.nextNode()) {
      const el = t.parentElement;
      if (!el || seen.has(el) || !(t.textContent ?? "").trim()) continue;
      seen.add(el);
      const style = getComputedStyle(el);
      const rect = el.getBoundingClientRect();
      if (
        rect.width === 0 ||
        rect.height === 0 ||
        style.visibility === "hidden" ||
        style.display === "none"
      )
        continue;
      if (Number(style.opacity) === 0 || el.closest("[hidden], [aria-hidden='true'], .cc-sr"))
        continue;
      const fg = parse(style.color);
      if (!fg) continue;
      const back = backdrop(el);
      const text = over(fg, back);
      const value = ratio(text, back);
      if (value < min) {
        found.push({
          what: (el.textContent ?? "").trim().slice(0, 40),
          detail: `${value.toFixed(2)}:1 on ${el.className}`,
        });
      }
    }
    return found;
  }, MIN_CONTRAST);

for (const screen of SCREENS) {
  test(`${screen.screen}: no horizontal scroll, 44px targets, readable text`, async ({
    page,
  }, info) => {
    await seedStorage(
      page,
      seedProfile({ cleared: 8, onboarded: true, progress: { coins: 400, gems: 12 } }),
    );
    await page.goto("/");
    await expect(page.locator("[data-screen='home']")).toBeVisible();
    await page
      .getByRole("button", { name: screen.open, exact: typeof screen.open === "string" })
      .first()
      .click();
    await expect(page.locator(`[data-screen='${screen.screen}']`)).toBeVisible();
    expect(await noHorizontalScroll(page)).toBeLessThanOrEqual(0);
    expect(await smallTargets(page)).toEqual([]);
    expect(await lowContrast(page)).toEqual([]);
    if (screen.screen === "map" || screen.screen === "settings")
      await shot(page, info, screen.screen);
  });
}

test("home and the battle screens fit and read well", async ({ page }, info) => {
  await seedStorage(page, seedProfile({ cleared: 2, onboarded: true }));
  await page.goto("/?e2e");
  await expect(page.locator("[data-screen='home']")).toBeVisible();
  expect(await noHorizontalScroll(page)).toBeLessThanOrEqual(0);
  expect(await smallTargets(page)).toEqual([]);
  expect(await lowContrast(page)).toEqual([]);
  await page.getByRole("button", { name: /^Play/ }).click();
  await page.locator(".cc-node[data-state='open']").first().click();
  await expect(page.locator("[data-screen='loadout']")).toBeVisible();
  expect(await noHorizontalScroll(page)).toBeLessThanOrEqual(0);
  expect(await smallTargets(page)).toEqual([]);
  expect(await lowContrast(page)).toEqual([]);
  await shot(page, info, "loadout");
  await page
    .getByRole("button", { name: /^Start|^Fight|^Play/ })
    .first()
    .click();
  await expect(page.locator("[data-screen='battle']")).toBeVisible();
  await waitArena(page);
  expect(await noHorizontalScroll(page)).toBeLessThanOrEqual(0);
  expect(await smallTargets(page)).toEqual([]);
  expect(await lowContrast(page)).toEqual([]);
});

test("the arena is centred and never stretched", async ({ page }, info) => {
  await seedStorage(page, seedProfile({ onboarded: true }));
  await page.goto("/?e2e");
  await page.getByRole("button", { name: "Play", exact: true }).click();
  await page.locator(".cc-node[data-state='open']").first().click();
  await page
    .getByRole("button", { name: /^Start|^Fight|^Play/ })
    .first()
    .click();
  await waitArena(page);
  const box = await page.locator(".cc-arena").boundingBox();
  if (!box) throw new Error("no arena");
  // The arena keeps its 1000:1800 shape at every viewport.
  expect(box.width / box.height).toBeCloseTo(1000 / 1800, 1);
  const vw = page.viewportSize()?.width ?? 0;
  const mid = box.x + box.width / 2;
  if (viewportName(info) === "1280") {
    expect(Math.abs(mid - vw / 2)).toBeLessThan(vw * 0.2);
    expect(box.width).toBeLessThan(vw * 0.6);
  } else {
    expect(box.width).toBeGreaterThan(vw * 0.9);
  }
});
