import { strict as assert } from "node:assert";
import { copyFileSync, existsSync, mkdirSync, readFileSync } from "node:fs";
import { resolve } from "node:path";
import { chromium } from "@playwright/test";
import { playGrid } from "./grid-moves.mjs";

const out = process.env.THEME_OUT || "test-results/themes";
mkdirSync(out, { recursive: true });
const origin = process.env.THEME_ORIGIN || "https://review.test";
const browser = await chromium.launch();
const targets = readFileSync("../../tasks/epics/41-five-themes/inventory.csv", "utf8")
  .trim()
  .split("\n")
  .slice(1)
  .map((row) => row.split(","))
  .filter(
    ([id, slug]) =>
      existsSync("../two-player-shared/src/games/" + id + "-" + slug + "/theme-manifest.ts") &&
      (!process.env.GAME || process.env.GAME.split(",").includes(slug)),
  );
assert(targets.length);
async function advancePlayfield(page, slug) {
  const phase = () => page.getByTestId("match").getAttribute("data-phase");
  const advance = async () => {
    await page.evaluate(
      () =>
        new Promise((resolve) => {
          window.advanceReviewFrame(50);
          requestAnimationFrame(() => requestAnimationFrame(() => resolve()));
        }),
    );
  };
  for (let frame = 0; frame < 100 && (await phase()) === "countdown"; frame++) await advance();
  assert.equal(await phase(), "playing", slug);
  if (slug === "cracking-ice") {
    const touch = await page.context().newCDPSession(page);
    const points = [180, 560].map((y, id) => ({ x: 180, y, id }));
    await touch.send("Input.dispatchTouchEvent", { type: "touchStart", touchPoints: points });
    await touch.send("Input.dispatchTouchEvent", {
      type: "touchMove",
      touchPoints: points.map((p) => ({ ...p, x: p.id ? 235 : 125 })),
    });
  }
  for (let frame = 0; frame < 20 && (await page.locator("[data-kind=go]").count()); frame++) {
    if (slug === "spike-flap" && frame === 5) {
      await page.touchscreen.tap(180, 180);
      await page.touchscreen.tap(180, 560);
    }
    await advance();
  }
  assert.equal(await phase(), "playing", slug);
}

async function capture(theme) {
  const page = await browser.newPage({
    viewport: { width: 360, height: 740 },
    reducedMotion: "reduce",
    hasTouch: true,
  });
  page.setDefaultTimeout(13000);
  const errors = [];
  page.on("pageerror", (error) => errors.push(error.message));
  page.on("response", (response) => {
    if (response.status() >= 400 && response.url().includes("/assets/"))
      errors.push(response.url());
  });
  if (!process.env.THEME_ORIGIN)
    await page.route("**/*", (route) => {
      const url = new URL(route.request().url());
      if (url.origin !== origin) return route.abort();
      return route.fulfill({
        path: url.pathname.startsWith("/assets/")
          ? resolve("dist" + url.pathname)
          : "dist/index.html",
      });
    });
  await page.addInitScript(
    (games) => {
      if (
        location.pathname.endsWith("/play/local") &&
        games.includes(location.pathname.split("/")[2])
      ) {
        let time = 0;
        performance.now = () => time;
        window.advanceReviewFrame = (delta) => {
          time += delta;
        };
      }

      let seed = 197;
      Math.random = () => {
        seed = (seed * 16807) % 2147483647;
        return seed / 2147483647;
      };
    },
    targets.filter((row) => row[11] >= "05").map((row) => row[1]),
  );
  const shot = async (label) => {
    await page.evaluate(() => document.fonts.ready);
    assert.deepEqual(errors, []);
    assert(await page.evaluate(() => document.body.scrollWidth <= innerWidth));
    await page.screenshot({
      path: out + "/" + theme + "-" + label + ".png",
      animations: "disabled",
    });
  };
  try {
    await page.goto(origin + "/settings/appearance");
    await page.locator(".samples button[aria-pressed=true]").waitFor();
    const before = await page.locator("html").getAttribute("data-duo-theme");
    assert.equal(before, "pop");
    const button = page.locator(".samples button").filter({ hasText: new RegExp(theme, "i") });
    await button.click();
    assert.equal(await page.locator("html").getAttribute("data-duo-theme"), before);
    await page.getByText("Cancel", { exact: true }).click();
    assert.equal(
      await page.locator(".samples button").first().getAttribute("aria-pressed"),
      "true",
    );
    await button.click();
    await page.getByText("Apply", { exact: true }).click();
    await page
      .locator("html[data-duo-theme=" + theme + "] .choices button:enabled")
      .first()
      .waitFor();
    await shot("settings");
    await page.goto(origin + "/");
    await page.locator("html[data-duo-theme=" + theme + "] .showcase").waitFor();
    await page.evaluate(() =>
      Promise.all(
        Array.from(document.querySelectorAll(".showcase img"), (img) => {
          img.loading = "eager";
          return img.decode();
        }),
      ),
    );
    await shot("home");
    for (const [, slug, , , renderer, , , , , , , batch] of targets) {
      if (renderer === "room") {
        await page.goto(origin + "/games/" + slug);
        await page.getByRole("button", { name: /Create room/ }).waitFor();
        assert.equal(await page.getByTestId("start").count(), 0);
        await shot(slug + "-ready");
        for (const width of [360, 390]) {
          const screenshots = process.env.THEME_ROOM_SHOTS;
          if (screenshots)
            copyFileSync(
              resolve(screenshots, slug + "-" + theme + "-" + width + ".png"),
              resolve(out, theme + "-" + slug + "-" + width + ".png"),
            );
        }
        await page.setViewportSize({ width: 360, height: 740 });
        continue;
      }
      await page.goto(origin + "/games/" + slug + "/play/local");
      await page.getByTestId("match").waitFor();
      await shot(slug + "-ready");
      if (batch >= "05") await advancePlayfield(page, slug);
      await page.locator("[data-testid=match][data-phase=playing]").waitFor();
      await page.locator(".duo-banner__digit").first().waitFor({ state: "hidden" });
      await playGrid(page, slug);
      if (slug === "mystery-faces" || slug === "animal-quiz") {
        const prefix = slug === "mystery-faces" ? "mf" : "aq";
        await page.getByTestId(prefix + "-grid-p1").waitFor();
        const hidden = page.getByTestId(prefix + "-p2");
        assert.equal(await hidden.getAttribute("data-face"), "cover");
        assert.equal(await hidden.locator("svg,button,[data-state]").count(), 0);
        assert.equal(await page.locator(".aq__badge,.mf-card--marked").count(), 0);
      }

      if (slug === "poker") {
        await page.locator(".mh-pass").waitFor();
        assert.equal(await page.locator(".mh-private").count(), 0);
        assert.equal(await page.locator(".mh-mini .mh-card:not(.mh-back)").count(), 0);
      }
      if (slug === "pair-flip") await page.getByTestId("card-p1-0").click();
      if (slug === "shut-the-box") await page.getByTestId("roll-p1").click();
      if (slug === "dice-sheet-2") await page.getByTestId("ds-roll-p1").click();
      if (slug === "tic-tac-toe") {
        for (const move of ["p1-0-0", "p2-0-1"])
          await page.getByTestId("board-" + move.replace("-", "-tap-")).click();
        await page.locator(".ttt-board .ttt-mark--p2 image").first().waitFor();
      }
      await page.evaluate(() =>
        Promise.all(
          [
            ...new Set(Array.from(document.querySelectorAll("svg image"), (el) => el.href.baseVal)),
          ].map((src) => {
            const img = new Image();
            img.src = src;
            return img.decode();
          }),
        ),
      );
      for (const width of [360, 390]) {
        await page.setViewportSize({ width, height: width === 360 ? 740 : 844 });
        await page.evaluate(
          () =>
            new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(() => done()))),
        );
        if (slug === "four-in-a-row") {
          for (const seat of ["p1", "p2"]) {
            const board = page.getByTestId("fiar-board-" + seat);
            await board.locator(".fiar-back").waitFor();
            assert.equal(await board.locator("[data-seat] image").count(), 6);
            assert((await board.locator(".fiar-back").boundingBox()).width > width * 0.6);
          }
        }
        if (batch >= "05") {
          const surface = await page.locator("[data-arena]").evaluate((root) =>
            Array.from(
              root.querySelectorAll(
                "svg :is(rect,path,circle,ellipse,polygon), :is(div,section,button)",
              ),
            ).some((el) => {
              const style = getComputedStyle(el);
              const box = el.getBoundingClientRect();
              return (
                (style.fill.includes("#arena-") ||
                  (style.getPropertyValue("--material") === "paint" &&
                    style.backgroundImage.includes("gradient"))) &&
                el.checkVisibility() &&
                box.width * box.height > 1000 &&
                box.right > 0 &&
                box.bottom > 0 &&
                box.left < innerWidth &&
                box.top < innerHeight
              );
            }),
          );
          assert(surface, theme + " missing playfield material on " + slug);
        }
        await shot(slug + "-" + width);
      }
      await page.setViewportSize({ width: 360, height: 740 });
      if (slug === "fleet-hunt") {
        await page.getByTestId("fh-ready-p1").click();
        await page.getByTestId("fh-cover-p1").waitFor();
        assert.equal(await page.getByTestId("fh-p1").locator(".fh-ship").count(), 0);
      }
      if (slug === "tic-tac-toe") {
        for (const move of ["p1-1-0", "p2-1-1", "p1-2-0"])
          await page.getByTestId("board-" + move.replace("-", "-tap-")).click();
        await page.locator("[data-phase=round-end]").waitFor();
        await shot(slug + "-result");
      } else {
        await page.evaluate(() => {
          Object.defineProperty(document, "hidden", { value: true, configurable: true });
          Object.defineProperty(document, "visibilityState", {
            value: "hidden",
            configurable: true,
          });
          document.dispatchEvent(new Event("visibilitychange"));
        });
        if (slug === "poker") await page.getByRole("button", { name: "Resume" }).waitFor();
        else await page.locator("[data-kind=paused]").first().waitFor();
        await shot(slug + "-pause");
      }
      console.log(theme, slug);
    }
  } finally {
    await page.close();
  }
}
try {
  const ids = ["pop", "rush", "club", "puff", "byte"].filter(
    (id) => !process.env.THEME || process.env.THEME === id,
  );
  assert(ids.length);
  const results = await Promise.allSettled(ids.map(capture));
  for (const res of results) if (res.status === "rejected") throw res.reason;
} finally {
  await browser.close();
}
