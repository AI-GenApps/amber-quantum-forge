// Home grid thumbnails: node scripts/make-thumbnails.cjs [slug...], with vite already serving on PORT
// (default 4370). Captures seat 1's play area of each game vs Friend, with text and score pills hidden,
// and writes src/assets/thumbs/<slug>.webp. Name slugs to redo only those.
const fs = require("fs");
const path = require("path");
const { chromium } = require("@playwright/test");

const URL_ = "http://127.0.0.1:" + (process.env.PORT || 4370);
const OUT = path.join(__dirname, "../../two-player-shared/src/assets/thumbs");
const SIZE = 192;
const MAX_BYTES = 8000;
/** Milliseconds of play before the capture. */
const WAIT = 1500;
/** Cell centres of the 3 by 3 boards, as fractions of the seat. */
const CELL = [0.22, 0.5, 0.78];
const ROW = [0.27, 0.56, 0.84];
/**
 * Per game overrides. `wait`: capture sooner or later. `zoom`, `x`, `y`: crop a smaller square,
 * centred at that fraction of the seat, when the whole seat reads poorly at thumbnail size.
 * `taps`: opening moves, seats taking turns, so that an empty board has pieces on it.
 * `drag`: a path seat 1 draws with one finger, held down until the capture.
 */
const SHOTS = {
  "brick-rally": { zoom: 1.15, y: 0.6, wait: 2200 },
  "cheese-dash": { zoom: 2, x: 0.2, y: 0.72 },
  "flip-runner": { zoom: 2, y: 0.75 },
  "hoop-flap": { wait: 500 },
  // The golf games draw their score line inside the play area: crop below it.
  "mini-golf": { zoom: 1.14, y: 1 },
  "power-kick-golf": { zoom: 1.35, x: 0.4, y: 0.57 },
  "putt-shot": { zoom: 1.35, x: 0.4, y: 0.57 },
  "splat-race": {
    drag: [
      [0.5, 0.6],
      [0.15, 0.3],
      [0.85, 0.3],
      [0.8, 0.75],
      [0.2, 0.7],
    ],
    wait: 300,
  },
  "star-catcher": { zoom: 1.4, y: 0.6 },
  "sushi-snatch": { zoom: 1.2, y: 0.3 },
  "ten-pin-bowling": { zoom: 1.4, x: 0.62, y: 0.4 },
  "tic-tac-toe": {
    taps: [
      [CELL[1], ROW[1]],
      [CELL[0], ROW[0]],
      [CELL[2], ROW[0]],
      [CELL[0], ROW[2]],
      [CELL[0], ROW[1]],
    ],
  },
  "super-tic-tac-toe": {
    taps: [
      [0.5, 0.55],
      [0.5, 0.45],
      [0.5, 0.25],
      [0.4, 0.25],
      [0.22, 0.25],
      [0.3, 0.3],
    ],
  },
  "four-in-a-row": {
    taps: [0.5, 0.38, 0.5, 0.62, 0.38, 0.27].map((x) => [x, 0.5]),
  },
  "dots-and-boxes": {
    taps: [
      [0.43, 0.3],
      [0.35, 0.38],
      [0.5, 0.38],
      [0.43, 0.46],
      [0.58, 0.62],
      [0.65, 0.54],
    ],
  },
};

const HIDE_CSS = `
.duo-hud, .duo-strip, [class*="__label"], [class*="-label"], [class*="status"], [class*="hint"],
[class*="__chip"], [class*="-chip"], [class*="pill"]:not([class*="pillar"]), [class*="caption"],
[class*="clock"], [class*="banner"], [class*="badge"], [class*="timer"], .pt-hud, .pt-score,
.pt-hole, .pt-bar__track, .pt-bar__fill, .bw-head, .bw-strip, .bw-total, .bw-grand, .bw-frame,
.cr-strikes, [class*="sp-flick"], [class*="sf-hp"], .sf-throwno, .crown__time, .crown__meter,
.pt-ruler__text, .splat__digits { visibility: hidden !important; }
* { transition: none !important; }
`;

/** Blanks any remaining words; lone digits and symbols (card faces, sums) are part of the art. */
const blankWords = () => {
  for (const e of document.querySelectorAll("[data-testid='match'] *")) {
    const words = [...e.childNodes].some(
      (n) => n.nodeType === 3 && /[A-Za-z]{2}/.test(n.textContent),
    );
    if (!words) continue;
    e.style.setProperty("color", "transparent", "important");
    e.style.setProperty("text-shadow", "none", "important");
    if (e instanceof SVGElement) {
      e.style.setProperty("fill", "transparent", "important");
      e.style.setProperty("stroke", "transparent", "important");
    }
  }
};

/** Crops the capture to a square, scales it down and encodes it as WebP under the size limit. */
const encode = async ([png, crop, size, max]) => {
  const image = new Image();
  image.src = "data:image/png;base64," + png;
  await image.decode();
  const side = Math.min(image.width, image.height) / crop.zoom;
  const clamp = (v, span) => Math.max(0, Math.min(span - side, v * span - side / 2));
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = size;
  const context = canvas.getContext("2d");
  context.imageSmoothingQuality = "high";
  context.drawImage(
    image,
    clamp(crop.x, image.width),
    clamp(crop.y, image.height),
    side,
    side,
    0,
    0,
    size,
    size,
  );
  let data;
  for (let quality = 0.8; quality > 0.1; quality -= 0.1) {
    data = canvas.toDataURL("image/webp", quality).split(",")[1];
    if ((data.length * 3) / 4 <= max) break;
  }
  return data;
};

(async () => {
  fs.mkdirSync(OUT, { recursive: true });
  const browser = await chromium.launch();
  const context = () =>
    browser.newContext({
      viewport: { width: 390, height: 844 },
      hasTouch: true,
      isMobile: true,
      deviceScaleFactor: 2,
    });
  const first = await context();
  const home = await first.newPage();
  await home.goto(URL_);
  await home.locator("[data-game]").first().waitFor();
  const all = await home.$$eval("[data-testid='catalog'] [data-game]", (items) =>
    items.map((item) => item.dataset.game),
  );
  const games = process.argv.length > 2 ? process.argv.slice(2) : all;
  const failed = [];
  let next = 0;
  await Promise.all(
    [1, 2].map(async () => {
      const work = await context();
      const painter = await work.newPage();
      while (next < games.length) {
        const slug = games[next++];
        const crop = { zoom: 1, x: 0.5, y: 0.5, wait: WAIT, ...SHOTS[slug] };
        const game = await context();
        const page = await game.newPage();
        page.setDefaultTimeout(90000);
        try {
          await page.goto(URL_);
          await page
            .locator(`[data-game='${slug}'] button.catalog__open`)
            .click({ timeout: 90000 });
          await page.getByTestId("mode-friend").click();
          await page.getByTestId("start").click();
          await page
            .locator("[data-testid='match'][data-phase='playing']")
            .waitFor({ timeout: 90000 });
          for (const [i, [x, y]] of (crop.taps ?? []).entries()) {
            const box = await page.getByTestId(i % 2 ? "seat-p2" : "seat-p1").boundingBox();
            // The top seat is turned half a turn.
            const fx = i % 2 ? 1 - x : x;
            const fy = i % 2 ? 1 - y : y;
            await page.touchscreen.tap(box.x + fx * box.width, box.y + fy * box.height);
            await page.waitForTimeout(500);
          }
          if (crop.drag) {
            const box = await page.getByTestId("seat-p1").boundingBox();
            for (const [i, [x, y]] of crop.drag.entries()) {
              await page.mouse.move(box.x + x * box.width, box.y + y * box.height, { steps: 5 });
              if (i === 0) await page.mouse.down();
              await page.waitForTimeout(900);
            }
          }
          await page.waitForTimeout(crop.wait);
          await page.addStyleTag({ content: HIDE_CSS });
          await page.evaluate(blankWords);
          const clip = await page.getByTestId("seat-p1").boundingBox();
          const png = await page.screenshot({ clip });
          const webp = await painter.evaluate(encode, [
            png.toString("base64"),
            crop,
            SIZE,
            MAX_BYTES,
          ]);
          fs.writeFileSync(path.join(OUT, slug + ".webp"), Buffer.from(webp, "base64"));
        } catch (error) {
          failed.push(`${slug}: ${error.message.split("\n")[0]}`);
        }
        await game.close();
      }
      await work.close();
    }),
  );
  await browser.close();
  console.log(games.length, "games; failed:", failed.length, failed.join("\n"));
  if (failed.length) process.exitCode = 1;
})();
