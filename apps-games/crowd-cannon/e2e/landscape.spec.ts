import { expect, type Page, test } from "@playwright/test";
import {
  noHorizontalScroll,
  seedProfile,
  seedStorage,
  summary,
  viewportName,
  waitArena,
} from "./helpers";

/**
 * Issue #67: the landscape / desktop layout. Phones in portrait keep the old layout (HUD above and
 * below the arena); a wide viewport groups the HUD into two panels that hug the arena, with the
 * world's backdrop carried on behind it. These specs run on the desktop project only (they set their
 * own viewports); the portrait phone project is covered by `layout.spec.ts` and the parity check of
 * the store screenshots.
 */
test.beforeEach(({ browserName: _browser }, info) => {
  test.skip(viewportName(info) === "390", "sets its own viewports");
});

interface Box {
  readonly x: number;
  readonly y: number;
  readonly width: number;
  readonly height: number;
}

const startBattle = async (page: Page, level = 1): Promise<void> => {
  await seedStorage(page, seedProfile({ cleared: level - 1, onboarded: true }));
  await page.goto("/?e2e");
  await expect(page.locator("[data-screen='home']")).toBeVisible();
  await page.getByRole("button", { name: /^Play/ }).click();
  await page.locator(`.cc-node[data-level='${level}']`).click();
  await page
    .getByRole("button", { name: /^Start|^Fight|^Play/ })
    .first()
    .click();
  await waitArena(page);
};

const boxOf = async (page: Page, selector: string): Promise<Box> => {
  const box = await page.locator(selector).first().boundingBox();
  if (!box) throw new Error(`${selector} is not visible`);
  return box;
};

const overlaps = (a: Box, b: Box): boolean =>
  a.x < b.x + b.width && b.x < a.x + a.width && a.y < b.y + b.height && b.y < a.y + a.height;

const within = (box: Box, width: number, height: number): boolean =>
  box.x >= -0.5 &&
  box.y >= -0.5 &&
  box.x + box.width <= width + 0.5 &&
  box.y + box.height <= height + 0.5;

/** Every HUD element that must stay on screen, clear of the arena. */
const HUD_ELEMENTS = [
  ".cc-hud-top",
  ".cc-hud-top button[aria-label='Pause']",
  ".cc-hud-title",
  ".cc-hud-integrity",
  ".cc-hud-tower",
  ".cc-hud-bottom",
  ".cc-crowd",
  ".cc-champ",
] as const;

const SIZES = [
  { name: "1920x1080", width: 1920, height: 1080, panel: 300 },
  { name: "1280x720", width: 1280, height: 720, panel: 240 },
  { name: "1024x768", width: 1024, height: 768, panel: 240 },
  // An iPad Pro on its side takes the xl tier too.
  { name: "1366x1024", width: 1366, height: 1024, panel: 300 },
] as const;

/** Arena x in units under `clientX`: the arena is letterboxed and centred in its host (portrait phones). */
const arenaXOf = (clientX: number, host: Box): number => {
  const scale = Math.min(host.width / 1000, host.height / 1800);
  return (clientX - host.x - (host.width - 1000 * scale) / 2) / scale;
};

/** Aims with the mouse at `fraction` of the arena width and checks where the cannon ends up. */
const dragHornTo = async (page: Page, fraction: number): Promise<void> => {
  const arena = await boxOf(page, ".cc-arena");
  const x = arena.x + arena.width * fraction;
  await page.mouse.move(x - 30, arena.y + arena.height / 2);
  await page.mouse.down();
  await page.mouse.move(x, arena.y + arena.height / 2, { steps: 4 });
  await page.mouse.up();
  await page.evaluate(() =>
    (window as unknown as { __cc: { advance(n: number): void } }).__cc.advance(70),
  );
  const expected = Math.max(60, Math.min(940, arenaXOf(x, arena)));
  expect(Math.abs(((await summary(page))?.cannonX ?? -1) - expected)).toBeLessThan(10);
};

for (const size of SIZES) {
  test.describe(`landscape ${size.name}`, () => {
    test.use({ viewport: { width: size.width, height: size.height } });

    test("battle: HUD panels hug the arena, nothing scrolls or overlaps, scenery fills the sides", async ({
      page,
    }) => {
      await startBattle(page);
      expect(await noHorizontalScroll(page)).toBeLessThanOrEqual(0);
      const arena = await boxOf(page, ".cc-arena-frame");
      // The arena keeps its shape and uses the height, minus the frame's breathing room.
      expect(arena.width / arena.height).toBeCloseTo(1000 / 1800, 2);
      expect(arena.height).toBeGreaterThan(size.height - 40);
      expect(Math.abs(arena.x + arena.width / 2 - size.width / 2)).toBeLessThan(2);
      for (const selector of HUD_ELEMENTS) {
        const box = await boxOf(page, selector);
        expect(within(box, size.width, size.height), `${selector} on screen`).toBe(true);
        expect(overlaps(box, arena), `${selector} clear of the arena`).toBe(false);
      }
      // The panels sit next to the arena, not in the screen corners.
      const top = await boxOf(page, ".cc-hud-top");
      const bottom = await boxOf(page, ".cc-hud-bottom");
      expect(arena.x - (top.x + top.width)).toBeLessThan(40);
      expect(bottom.x - (arena.x + arena.width)).toBeLessThan(40);
      expect(top.width).toBeLessThanOrEqual(size.panel + 1);
      expect(bottom.width).toBeLessThanOrEqual(size.panel + 1);
      // The scenery is there, covers the whole screen and shows the world's backdrop.
      const scenery = await boxOf(page, ".cc-scenery");
      expect(scenery).toMatchObject({ x: 0, y: 0, width: size.width, height: size.height });
      const tile = await page
        .locator(".cc-scenery__tile")
        .first()
        .evaluate((el) => getComputedStyle(el).backgroundImage);
      expect(tile).toContain("url(");
    });

    test("battle: dragging the horn lands at the right arena x", async ({ page }) => {
      await startBattle(page);
      await dragHornTo(page, 0.2);
      await dragHornTo(page, 0.8);
      await dragHornTo(page, 0.5);
    });

    test("menu screens fill the screen with scenery and keep a centred column", async ({
      page,
    }) => {
      await seedStorage(page, seedProfile({ cleared: 8, onboarded: true }));
      await page.goto("/?e2e");
      await expect(page.locator("[data-screen='home']")).toBeVisible();
      expect(await noHorizontalScroll(page)).toBeLessThanOrEqual(0);
      // The page backdrop is the key art, behind everything.
      const backdrop = await page.evaluate(() => {
        const style = getComputedStyle(document.body, "::before");
        return { image: style.backgroundImage, position: style.position, z: style.zIndex };
      });
      expect(backdrop.image).toContain("url(");
      expect(backdrop.position).toBe("fixed");
      await page.getByRole("button", { name: /^Play/ }).click();
      await expect(page.locator("[data-screen='map']")).toBeVisible();
      expect(await noHorizontalScroll(page)).toBeLessThanOrEqual(0);
      const header = await boxOf(page, ".cc-header");
      expect(Math.abs(header.x + header.width / 2 - size.width / 2)).toBeLessThan(4);
      expect(header.width).toBeLessThanOrEqual(1121);
      if (size.width >= 1500) expect(header.width).toBeGreaterThan(1000);
    });
  });
}

test.describe("landscape: keyboard", () => {
  test.use({ viewport: { width: 1280, height: 720 } });

  test("arrow keys, Space and P still work", async ({ page }) => {
    await startBattle(page);
    const before = (await summary(page))?.cannonX ?? 500;
    await page.keyboard.down("ArrowLeft");
    await expect
      .poll(async () => (await summary(page))?.cannonX ?? 500, { timeout: 20_000 })
      .toBeLessThan(before - 60);
    await page.keyboard.up("ArrowLeft");
    await page.keyboard.press("p");
    await expect(page.getByRole("button", { name: "Resume" })).toBeVisible();
    await page.keyboard.press("p");
    await expect(page.getByRole("button", { name: "Resume" })).toBeHidden();
    await expect(page.locator(".cc-hud-keys")).toBeVisible();
  });
});

test.describe("landscape: tablet touch", () => {
  test.use({ viewport: { width: 1024, height: 768 }, hasTouch: true });

  test("a tap in the arena aims the horn, and the champion button is a touch target", async ({
    page,
  }) => {
    await startBattle(page);
    const arena = await boxOf(page, ".cc-arena");
    const before = (await summary(page))?.cannonX ?? 500;
    await page.touchscreen.tap(arena.x + arena.width * 0.15, arena.y + arena.height * 0.5);
    await expect.poll(async () => (await summary(page))?.cannonX ?? 500).toBeLessThan(before - 60);
    await page.touchscreen.tap(arena.x + arena.width * 0.85, arena.y + arena.height * 0.5);
    await expect.poll(async () => (await summary(page))?.cannonX ?? 0).toBeGreaterThan(before + 60);
    const champ = await boxOf(page, ".cc-champ");
    expect(champ.height).toBeGreaterThanOrEqual(44);
    // The keyboard hint is for keyboards: a touch-only device does not show it.
    await expect(page.locator(".cc-hud-keys")).toBeHidden();
  });
});

test.describe("rotation and resizing", () => {
  test.use({ viewport: { width: 390, height: 844 } });

  test("portrait keeps the old layout; rotating mid-battle re-lays out and input still maps", async ({
    page,
  }) => {
    // The dev stress level never ends, so the battle outlives every rotation of the test.
    await seedStorage(page, seedProfile({ onboarded: true }));
    await page.goto("/?e2e&stress=1");
    await waitArena(page);
    // Portrait: the arena fills the width, the HUD is above and below it, the scenery is not drawn.
    let arena = await boxOf(page, ".cc-arena-frame");
    const topPortrait = await boxOf(page, ".cc-hud-top");
    const bottomPortrait = await boxOf(page, ".cc-hud-bottom");
    expect(arena.width).toBeGreaterThan(385);
    expect(topPortrait.y + topPortrait.height).toBeLessThanOrEqual(arena.y + 1);
    expect(bottomPortrait.y).toBeGreaterThanOrEqual(arena.y + arena.height - 1);
    await expect(page.locator(".cc-scenery")).toBeHidden();
    await expect(page.locator(".cc-hud-keys")).toBeHidden();
    expect(await noHorizontalScroll(page)).toBeLessThanOrEqual(0);
    await dragHornTo(page, 0.25);

    // Rotate: a phone on its side (compact tier), then a window resized wide (as a portal iframe is).
    for (const [width, height] of [
      [844, 390],
      [1280, 720],
      [390, 844],
      [1920, 1080],
      [768, 1024],
    ] as const) {
      await page.setViewportSize({ width, height });
      await expect
        .poll(async () => {
          const canvas = await boxOf(page, ".cc-arena canvas");
          const frame = await boxOf(page, ".cc-arena");
          return Math.abs(canvas.width - frame.width) + Math.abs(canvas.height - frame.height);
        })
        .toBeLessThan(2);
      expect(await noHorizontalScroll(page)).toBeLessThanOrEqual(0);
      arena = await boxOf(page, ".cc-arena-frame");
      const landscape = width / height >= 1.2;
      expect(within(arena, width, height)).toBe(true);
      if (landscape) {
        expect(arena.width / arena.height).toBeCloseTo(1000 / 1800, 1);
        for (const selector of HUD_ELEMENTS) {
          const box = await boxOf(page, selector);
          expect(within(box, width, height), `${selector} on screen at ${width}x${height}`).toBe(
            true,
          );
          expect(overlaps(box, arena), `${selector} clear of the arena`).toBe(false);
        }
        await expect(page.locator(".cc-scenery")).toBeVisible();
      } else {
        const top = await boxOf(page, ".cc-hud-top");
        expect(top.y + top.height).toBeLessThanOrEqual(arena.y + 1);
        await expect(page.locator(".cc-scenery")).toBeHidden();
      }
      await dragHornTo(page, 0.3);
      await dragHornTo(page, 0.7);
    }
  });
});

test.describe("landscape: mouse hover", () => {
  test.use({ viewport: { width: 1280, height: 720 } });

  test("hovering over the side panels does not drag the horn; hovering over the arena aims it", async ({
    page,
  }) => {
    await seedStorage(page, seedProfile({ onboarded: true }));
    await page.goto("/?e2e&stress=1");
    await waitArena(page);
    const advance = (n: number): Promise<void> =>
      page.evaluate(
        (ticks) =>
          (window as unknown as { __cc: { advance(n: number): void } }).__cc.advance(ticks),
        n,
      );
    const cannon = async (): Promise<number> => (await summary(page))?.cannonX ?? -1;
    const start = await cannon();
    const bottom = await boxOf(page, ".cc-hud-bottom");
    const top = await boxOf(page, ".cc-hud-top");
    await page.mouse.move(bottom.x + bottom.width - 8, bottom.y + 10);
    // One jump from panel to panel: a path across the arena would rightly aim.
    await page.mouse.move(top.x + 10, top.y + top.height - 10);
    await advance(80);
    expect(Math.abs((await cannon()) - start)).toBeLessThan(5);
    // Over the arena it aims, as before.
    const arena = await boxOf(page, ".cc-arena");
    await page.mouse.move(arena.x + arena.width * 0.2, arena.y + arena.height / 2);
    await advance(80);
    const aimed = await cannon();
    expect(aimed).toBeLessThan(start - 100);
    // Leaving for the panel keeps the horn where it was.
    await page.mouse.move(bottom.x + 20, bottom.y + 12);
    await advance(80);
    expect(Math.abs((await cannon()) - aimed)).toBeLessThan(5);
  });
});

test.describe("landscape: phone emulation, compact tier", () => {
  test.use({
    viewport: { width: 844, height: 390 },
    isMobile: true,
    hasTouch: true,
    deviceScaleFactor: 3,
  });

  test("a phone on its side fits the HUD and a touch drag maps to the arena", async ({ page }) => {
    await seedStorage(page, seedProfile({ onboarded: true }));
    await page.goto("/?e2e&stress=1");
    await waitArena(page);
    expect(await noHorizontalScroll(page)).toBeLessThanOrEqual(0);
    const arena = await boxOf(page, ".cc-arena-frame");
    expect(arena.width / arena.height).toBeCloseTo(1000 / 1800, 1);
    for (const selector of HUD_ELEMENTS) {
      const box = await boxOf(page, selector);
      expect(within(box, 844, 390), `${selector} on screen`).toBe(true);
      expect(overlaps(box, arena), `${selector} clear of the arena`).toBe(false);
    }
    await expect(page.locator(".cc-hud-keys")).toBeHidden();
    const host = await boxOf(page, ".cc-arena");
    const cdp = await page.context().newCDPSession(page);
    const touch = (
      type: "touchStart" | "touchMove" | "touchEnd",
      x: number,
      y: number,
    ): Promise<unknown> =>
      cdp.send("Input.dispatchTouchEvent", {
        type,
        touchPoints: type === "touchEnd" ? [] : [{ x, y }],
      });
    const y = host.y + host.height / 2;
    for (const fraction of [0.2, 0.8]) {
      const x = host.x + host.width * fraction;
      await touch("touchStart", x - 20, y);
      await touch("touchMove", x, y);
      await touch("touchEnd", x, y);
      await page.evaluate(() =>
        (window as unknown as { __cc: { advance(n: number): void } }).__cc.advance(70),
      );
      const expected = arenaXOf(x, host);
      expect(Math.abs(((await summary(page))?.cannonX ?? -1) - expected)).toBeLessThan(12);
    }
  });
});

test.describe("landscape: mid-size window", () => {
  test.use({ viewport: { width: 760, height: 630 } });

  test("the world name wraps instead of truncating, and the page backdrop is off during a battle", async ({
    page,
  }) => {
    await seedStorage(page, seedProfile({ onboarded: true }));
    await page.goto("/?e2e&stress=1");
    await waitArena(page);
    const fits = await page
      .locator(".cc-hud-title span")
      .evaluate((el) => el.scrollWidth <= el.clientWidth && el.textContent === "Frostspire Crown");
    expect(fits).toBe(true);
    const display = await page.evaluate(() => getComputedStyle(document.body, "::before").display);
    expect(display).toBe("none");
    expect(await noHorizontalScroll(page)).toBeLessThanOrEqual(0);
  });
});
