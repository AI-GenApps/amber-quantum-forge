import { existsSync, readdirSync, readFileSync } from "node:fs";
import { resolve } from "node:path";
import { expect, test } from "@playwright/test";
import { contests, pairGames, tables } from "@repo/duo-protocol/games";
import { manifest } from "@repo/duo-protocol/party";
import { shapes } from "../../two-player-shared/src/online/shape";
import type {} from "./stage-polish";

test.beforeEach(async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.route("**/stage-test", (r) =>
    r.fulfill({
      contentType: "text/html",
      body: '<!doctype html><body><script type="module" src="/e2e/stage-polish.tsx"></script></body>',
    }),
  );
  await page.goto("/stage-test");
  await page.waitForFunction(() => typeof window.setupRoom === "function");
});
test("all room shapes preserve visible play and suppress seat codes and orphaned turn markers", async ({
  page,
}) => {
  test.setTimeout(120000);
  const games = [...pairGames, ...tables, manifest.game];
  expect(Object.keys(shapes).sort()).toEqual([...new Set([...games, ...contests])].sort());
  for (const slug of games)
    for (const n of [1, 2]) {
      const state = await page.evaluate(
        async ({ slug, n }) => {
          window.setupRoom(slug, n);
          const visible = await window.drawStage(slug, n, n === 2);
          const field = document.querySelector("main");
          if (!field) throw Error(slug);
          const markers = [...field.querySelectorAll(".duo-hud--prompt")].filter(
            (el) => !el.textContent?.trim() && el.querySelector("svg,[aria-hidden=true]"),
          );
          const box = field.getBoundingClientRect();

          const frog = field.querySelector('[data-testid="ff-meadow"] rect:nth-child(2)');
          const label = field.querySelector(".ff__hint");
          if (slug === "frog-flies" && !(frog && label)) throw Error("Frog hint missing");
          return {
            visible,
            markers: markers.length,
            seatCodes: /\b(P[12]|Blue|Red)\b/.test(document.body.innerText),
            h: box.height,
            overlap:
              frog && label
                ? frog.getBoundingClientRect().bottom > label.getBoundingClientRect().top
                : false,
          };
        },
        { slug, n },
      );
      expect.soft(state.visible, slug).toBe(true);
      expect.soft(state.seatCodes, slug).toBe(false);
      expect.soft(state.markers, slug).toBe(0);
      expect.soft(state.overlap, slug).toBe(false);
      if (shapes[slug] === "G" || ["mancala", "ten-pin-bowling", "poker"].includes(slug))
        expect.soft(state.h, slug).toBeLessThan(530);
      if (["chess", "tic-tac-toe", "snakes-ladders", "ten-pin-bowling"].includes(slug))
        expect.soft(state.h, slug).toBeLessThan(470);
      if (slug === "air-hockey") expect(state.h).toBe(752);
      if (slug === "poker") {
        expect(state.h).toBe(360);
        expect(
          await page.locator(".holdem").evaluate((el) => el.scrollHeight - el.clientHeight),
        ).toBeLessThanOrEqual(1);
      }
      if (slug === "chess")
        await expect(page.locator(".chs-sq").first()).toHaveAttribute("width", "46");
    }
});
test("both chess avatars use each theme's piece fills", async ({ page }) => {
  for (const id of ["pop", "rush", "club", "puff", "byte"] as const) {
    const fills = await page.evaluate(async (id) => {
      window.themeRoom(id);
      window.setupRoom("chess", 1);
      await window.drawStage("chess", 1);
      return [1, 2].map((n) => {
        const avatar = document.querySelector('.stage-player[data-seat="' + n + '"] .stage-avatar');
        const piece = document.querySelector(
          ".chs-piece[data-owner=p" + n + "]>g>path:not([fill=none])",
        );
        if (!avatar || !piece) throw Error("Missing piece or player");
        return [getComputedStyle(avatar).backgroundColor, getComputedStyle(piece).fill];
      });
    }, id);
    for (const [bar, piece] of fills) expect.soft(bar, id).toBe(piece);
  }
});

test("avatar colours match every illustrated seat and the fixed or theme palette", async ({
  page,
}) => {
  const games = [...pairGames, ...tables, manifest.game];
  const colors = await page.evaluate((games) => {
    const results = [];
    for (const slug of games) {
      window.setupRoom(slug, 1);
      for (const id of ["pop", "rush", "club", "puff", "byte"] as const) {
        window.themeRoom(id);
        const frame = document.querySelector<HTMLElement>(".room-stage");
        const swatch = document.createElement("span");
        document.body.append(swatch);
        const value = (c: string) => {
          swatch.style.color = c;
          return getComputedStyle(swatch).color;
        };
        for (const n of [1, 2]) {
          const avatar = document.querySelector(
            '.stage-player[data-seat="' + n + '"] .stage-avatar',
          );
          if (!avatar) throw Error("Missing seat");
          const actual = getComputedStyle(avatar).backgroundColor;
          const paint = frame?.dataset.paint;
          const expected =
            paint === "fixed"
              ? value(n === 1 ? "#ff6b57" : "#4f9dff")
              : value(n === 1 ? "var(--duo-red)" : "var(--duo-blue)");
          results.push({ slug, id, n, paint, actual, expected });
        }
        swatch.remove();
      }
    }
    return results;
  }, games);
  const root = resolve("../two-player-shared/src/games");
  const dirs = readdirSync(root);
  for (const { slug, id, n, paint, actual, expected } of colors) {
    const dir = dirs.find((d) => d.replace(/^\d+-/, "") === slug);
    if (!dir) throw Error(slug);
    const art = resolve(root, dir, "artwork", id, "p" + n + ".svg");
    if (existsSync(art) && !["snakes-ladders", "palm-slap"].includes(slug)) {
      expect(paint, slug).toBe("sprite");
      const hex =
        "#" +
        actual
          .match(/\d+/g)
          ?.map((v) => Number(v).toString(16).padStart(2, "0"))
          .join("");
      expect(readFileSync(art, "utf8").toLowerCase(), slug + " " + id).toContain(hex);
    } else if (slug !== "snakes-ladders" && slug !== "chess")
      expect.soft(actual, slug + " " + id).toBe(expected);
  }
});

test("bounded fields keep the play surface at its full width", async ({ page }) => {
  for (const width of [320, 390, 430]) {
    await page.setViewportSize({ width, height: 844 });
    for (const slug of [...pairGames, ...tables, manifest.game]) {
      if (shapes[slug] !== "G" && !["mancala", "ten-pin-bowling"].includes(slug)) continue;
      const sizes = await page.evaluate(async (slug) => {
        const measure = async (bounded: boolean) => {
          window.setupRoom(slug, 1, bounded);
          await window.drawStage(slug, 1);
          const items = [
            ...document.querySelectorAll(
              "main svg :is(circle,ellipse,rect,path,image), main .party-grid",
            ),
          ]
            .filter((el) => !el.closest("defs,clipPath,mask"))
            .map((el) => el.getBoundingClientRect())
            .filter(
              (b) =>
                b.width > 4 &&
                b.width < innerWidth - 1 &&
                b.height > 4 &&
                b.height < innerWidth * 1.35,
            );
          return Math.max(0, ...items.map((b) => Math.min(b.width, b.height)));
        };
        return [await measure(false), await measure(true)] as const;
      }, slug);
      expect.soft(sizes[1], slug + " " + width).toBeGreaterThanOrEqual(sizes[0] - 1);
    }
  }
});
