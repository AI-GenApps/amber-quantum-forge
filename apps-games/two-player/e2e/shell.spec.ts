import { expect, test } from "@playwright/test";
import { ENTRIES } from "../../two-player-shared/src/catalog/entries";
import { centre, shot, startSandbox, touchDown, touchUp, VIEWPORT } from "./helpers";

test.use({ viewport: VIEWPORT, hasTouch: true, isMobile: true });

test("home lists the developer sandbox and the pre-game card shows rules, modes and levels", async ({
  page,
}) => {
  await page.goto("/");
  await expect(page.locator("[data-testid='catalog'] [data-game]")).toHaveCount(ENTRIES.length);
  await expect(page.getByTestId("score-pill")).toContainText("Red");
  await shot(page, "home.png");
  await page
    .locator("[data-testid='sandbox'] [data-game='sandbox-tap'] button.catalog__open")
    .click();
  await expect(page.getByTestId("pregame-title")).toHaveText("Sandbox: Tap Race");
  await expect(page.getByTestId("pregame-rules")).toContainText("first to ten taps");
  await expect(page.getByTestId("mode-friend")).toHaveAttribute("aria-pressed", "true");
  await page.getByTestId("mode-bot").click();
  await expect(page.getByTestId("levels").getByRole("button")).toHaveText([
    "Easy",
    "Medium",
    "Hard",
  ]);
  await page.getByTestId("level-3").click();
  await shot(page, "pre-game-card.png");
});

test("two simultaneous touches, one in each seat zone, both register with separate counters", async ({
  page,
}) => {
  await startSandbox(page, "sandbox-tap");
  await expect(page.getByTestId("match")).toHaveAttribute("data-phase", "playing");
  await expect(page.getByTestId("overlay-p1")).toHaveCount(0);

  const cdp = await page.context().newCDPSession(page);
  const p1 = await centre(page, "zone-p1");
  const p2 = await centre(page, "zone-p2");
  expect(p2.y).toBeLessThan(p1.y);

  await touchDown(cdp, [
    { ...p1, id: 1 },
    { ...p2, id: 2 },
  ]);
  await touchUp(cdp);
  await expect(page.getByTestId("taps-p1")).toHaveText("1");
  await expect(page.getByTestId("taps-p2")).toHaveText("1");
  await expect(page.getByTestId("zone-p1")).toHaveAttribute("data-downs", "1");
  await expect(page.getByTestId("zone-p2")).toHaveAttribute("data-downs", "1");

  // Seat 1 uses two fingers while seat 2 uses one: three points in one event, counted per seat.
  await touchDown(cdp, [
    { ...(await centre(page, "zone-p1", -60)), id: 3 },
    { ...(await centre(page, "zone-p1", 60)), id: 4 },
    { ...(await centre(page, "zone-p2", 40)), id: 5 },
  ]);
  await touchUp(cdp);
  await expect(page.getByTestId("taps-p1")).toHaveText("3");
  await expect(page.getByTestId("taps-p2")).toHaveText("2");
  await shot(page, "split-screen-sandbox.png");
});

test("a third finger in one seat is ignored while two are down", async ({ page }) => {
  await startSandbox(page, "sandbox-tap");
  await expect(page.getByTestId("match")).toHaveAttribute("data-phase", "playing");
  await expect(page.getByTestId("overlay-p1")).toHaveCount(0);
  const cdp = await page.context().newCDPSession(page);
  await touchDown(cdp, [
    { ...(await centre(page, "zone-p1", -90)), id: 1 },
    { ...(await centre(page, "zone-p1")), id: 2 },
    { ...(await centre(page, "zone-p1", 90)), id: 3 },
  ]);
  await expect(page.getByTestId("zone-p1")).toHaveAttribute("data-pointers", "2");
  await expect(page.getByTestId("taps-p1")).toHaveText("2");
  await touchUp(cdp);
  await expect(page.getByTestId("zone-p1")).toHaveAttribute("data-pointers", "0");
});

test("the top seat is rotated half a turn and the strip clears the safe areas", async ({
  page,
}) => {
  await startSandbox(page, "sandbox-tap");
  await expect(page.getByTestId("match")).toHaveAttribute("data-phase", "playing");
  const rotation = (id: string) =>
    page
      .locator(`[data-testid='${id}'] .duo-face`)
      .first()
      .evaluate((el) => getComputedStyle(el).transform);
  expect(await rotation("seat-p1")).toBe("none");
  expect(await rotation("seat-p2")).toBe("matrix(-1, 0, 0, -1, 0, 0)");

  // Pretend the device has a notch and a home bar: the seats keep their content clear of them.
  await page.addStyleTag({
    content:
      ":root{--duo-inset-top:47px;--duo-inset-bottom:34px;--duo-inset-left:12px;--duo-inset-right:12px}",
  });
  const strip = await page.getByTestId("center-strip").boundingBox();
  const p1 = await page.getByTestId("seat-p1").boundingBox();
  const p2 = await page.getByTestId("seat-p2").boundingBox();
  if (!strip || !p1 || !p2) throw new Error("layout boxes missing");
  expect(p2.y + p2.height).toBeCloseTo(strip.y, 0);
  expect(strip.y + strip.height).toBeCloseTo(p1.y, 0);
  expect(p1.y + p1.height).toBeCloseTo(VIEWPORT.height, 0);
  expect(Math.abs(p1.height - p2.height)).toBeLessThanOrEqual(1);
  const padding = (selector: string, side: "Bottom" | "Left") =>
    page
      .locator(selector)
      .first()
      .evaluate((el, key) => getComputedStyle(el)[key as "paddingBottom"], `padding${side}`);
  expect(await padding("[data-seat='p1'] .duo-face", "Bottom")).toBe("34px");
  expect(await padding("[data-seat='p2'] .duo-face", "Bottom")).toBe("47px");
  expect(await padding(".duo-strip", "Left")).toBe("12px");
  await expect(page.getByTestId("overlay-p1")).toHaveCount(0);
  await expect(page.getByTestId("score-p1")).toBeVisible();
  await expect(page.getByTestId("score-p2")).toBeVisible();
  await shot(page, "split-screen-safe-area.png");
});

test("the pass-the-device overlay hides the board between turns", async ({ page }) => {
  await startSandbox(page, "sandbox-pile");
  await expect(page.getByTestId("match")).toHaveAttribute("data-phase", "playing");
  await page.getByTestId("take-p1-3").click();
  const cover = page.getByTestId("pass-device");
  await expect(cover).toBeVisible();
  await expect(cover).toHaveAttribute("data-to", "p2");
  await expect(cover).toContainText("Pass the device to Blue");
  await shot(page, "pass-the-device.png");
  await page.getByTestId("pass-device-ready").click();
  await expect(cover).toHaveCount(0);
  await expect(page.getByTestId("pile-left-p2")).toHaveText("12");
});

test("the exit tab leaves the match only on a long press", async ({ page }) => {
  await startSandbox(page, "sandbox-tap");
  await expect(page.getByTestId("match")).toBeVisible();
  const tab = page.getByTestId("exit-tab");
  const box = await tab.boundingBox();
  if (!box) throw new Error("exit tab missing");
  const x = box.x + box.width / 2;
  const y = box.y + box.height / 2;

  // A short press only shows the hint.
  await page.mouse.move(x, y);
  await page.mouse.down();
  await page.waitForTimeout(150);
  await page.mouse.up();
  await expect(tab).toContainText("Hold to exit");
  await expect(page.getByTestId("match")).toBeVisible();

  // A long press leaves for the home screen.
  await page.mouse.move(x, y);
  await page.mouse.down();
  await expect(tab).toHaveAttribute("data-holding", "true");
  await page.waitForTimeout(900);
  await page.mouse.up();
  await expect(page.getByTestId("brand")).toBeVisible();
  await expect(page.getByTestId("match")).toHaveCount(0);
});

test("the exit tab also works from a held touch", async ({ page }) => {
  await startSandbox(page, "sandbox-tap");
  const cdp = await page.context().newCDPSession(page);
  const at = await centre(page, "exit-tab");
  await touchDown(cdp, [{ ...at, id: 1 }]);
  await page.waitForTimeout(950);
  // The hold alone leaves the match. The finger lifts afterwards: with games on the home screen the
  // lift lands on the catalog row under the exit tab, so it is checked before the lift.
  await expect(page.getByTestId("brand")).toBeVisible();
  await touchUp(cdp);
});

test("the dock hides while scrolling down, returns on the way up and leaves cards alone", async ({
  page,
}) => {
  await page.goto("/");
  const dock = page.getByTestId("dock");
  const screen = page.locator(".wg-screen");
  const scrollTo = (top: number) => screen.evaluate((el, y) => el.scrollTo(0, y), top);
  await expect(dock).toBeInViewport();

  // Swiping a row sideways is not scrolling the screen.
  await page
    .locator("[data-testid='row-RT'] ul")
    .evaluate((el) => el.scrollTo({ left: 300, behavior: "instant" }));
  await page.waitForTimeout(200);
  await expect(dock).toHaveAttribute("data-hidden", "false");

  await scrollTo(600);
  await expect(dock).toHaveAttribute("data-hidden", "true");
  await expect(dock).not.toBeInViewport();
  await scrollTo(500);
  await expect(dock).toHaveAttribute("data-hidden", "false");
  await expect(dock).toBeInViewport();

  // At the very end the last tile sits above the dock.
  await scrollTo(100_000);
  await expect(dock).toHaveAttribute("data-hidden", "true");
  await page.getByTestId("tab-games").focus();
  await page.keyboard.press("Tab");
  await expect(dock).toBeInViewport();
  const lastTile = await page.locator("[data-testid='sandbox'] [data-game]").last().boundingBox();
  const bar = await dock.boundingBox();
  if (!lastTile || !bar) throw new Error("layout boxes missing");
  expect(lastTile.y + lastTile.height).toBeLessThan(bar.y - 20);

  await page.getByTestId("surprise").click();
  await expect(page.getByTestId("pregame-title")).toBeVisible();
  await expect(dock).toHaveCount(0);
});

test("a hearted game is listed under Favourites after a reload", async ({ page }) => {
  await page.goto("/");
  await page.getByTestId("tab-favourites").click();
  await expect(page.getByTestId("favourites-empty")).toBeVisible();
  await expect(page.getByTestId("tab-favourites")).toHaveAttribute("aria-current", "page");
  await page.getByTestId("tab-games").click();
  await page.getByTestId("fav-chess").click();
  await page.reload();
  await page.locator(".wg-screen").evaluate((screen) => screen.scrollTo(0, 0));
  await expect(page.getByTestId("dock")).toHaveAttribute("data-hidden", "false");
  await page.getByTestId("tab-favourites").click();
  await expect(page.locator("[data-testid='favourites'] [data-game]")).toHaveCount(1);
  await page.locator("[data-game='chess'] button.catalog__open").click();
  await expect(page.getByTestId("pregame-favourite")).toHaveAttribute("aria-pressed", "true");
});

test("settings persist across a reload", async ({ page }) => {
  await page.goto("/");
  await page.getByTestId("open-settings").click();
  const sound = page.getByRole("switch", { name: "Sound" });
  const motion = page.getByRole("switch", { name: "Reduced motion" });
  await expect(sound).toHaveAttribute("aria-checked", "true");
  await sound.click();
  await motion.click();
  await page.getByTestId("fps-30").click();
  await shot(page, "settings.png");

  const stored = await page.evaluate(() => localStorage.getItem("duo-arcade.settings"));
  expect(JSON.parse(stored ?? "{}").data).toEqual({
    sound: false,
    haptics: true,
    reducedMotion: true,
    fpsCap: 30,
    theme: "pop",
  });

  await page.reload();
  await page.getByTestId("open-settings").click();
  await expect(page.getByRole("switch", { name: "Sound" })).toHaveAttribute(
    "aria-checked",
    "false",
  );
  await expect(page.getByRole("switch", { name: "Haptics" })).toHaveAttribute(
    "aria-checked",
    "true",
  );
  await expect(page.getByRole("switch", { name: "Reduced motion" })).toHaveAttribute(
    "aria-checked",
    "true",
  );
  await expect(page.getByTestId("fps-30")).toHaveAttribute("aria-pressed", "true");
  await expect(page.locator(".duo-app")).toHaveClass(/duo-reduced/);
});

test("a friend match feeds the tournament scoreboard, which survives a reload", async ({
  page,
}) => {
  await startSandbox(page, "sandbox-tap");
  for (let round = 0; round < 2; round += 1) {
    await expect(page.getByTestId("match")).toHaveAttribute("data-phase", "playing");
    await expect(page.getByTestId("overlay-p1")).toHaveCount(0);
    for (let i = 0; i < 10; i += 1) {
      const init = { pointerId: i + 1, clientX: 100, clientY: 600 };
      await page.getByTestId("zone-p1").dispatchEvent("pointerdown", init);
      await page.getByTestId("zone-p1").dispatchEvent("pointerup", init);
    }
    await expect(page.getByTestId("match")).not.toHaveAttribute("data-phase", "playing");
    if (round === 0)
      await expect(page.getByTestId("match")).toHaveAttribute("data-phase", "countdown", {
        timeout: 6000,
      });
  }
  await expect(page.getByTestId("match")).toHaveAttribute("data-phase", "match-end", {
    timeout: 6000,
  });
  await shot(page, "match-end.png");
  await page.getByTestId("home-p1").click();
  await expect(page.getByTestId("wins-p1")).toHaveText("1");
  await page.reload();
  await expect(page.getByTestId("wins-p1")).toHaveText("1");
  await expect(page.getByTestId("wins-p2")).toHaveText("0");
});

test("the app makes no request outside its own origin", async ({ page }) => {
  const foreign: string[] = [];
  page.on("request", (request) => {
    const url = request.url();
    if (
      !url.startsWith("http://127.0.0.1:4051") &&
      !url.startsWith("data:") &&
      !url.startsWith("blob:")
    ) {
      foreign.push(url);
    }
  });
  await startSandbox(page, "sandbox-tap", "bot", 2);
  await expect(page.getByTestId("match")).toHaveAttribute("data-phase", "playing");
  await page.waitForTimeout(500);
  expect(foreign).toEqual([]);
});
