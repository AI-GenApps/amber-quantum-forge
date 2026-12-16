import { expect, test } from "@playwright/test";
import {
  openAndStart,
  openGame,
  readMatch,
  runScript,
  seatPoint,
  shot,
  slugOf,
  startGame,
  VIEWPORT,
  waitForPlaying,
  waitForResult,
  watchConsole,
} from "./index";

/** Demonstrates every helper against the developer sandbox; later per-game smoke tests reuse them. */
test.use({ viewport: VIEWPORT, hasTouch: true, isMobile: true });

test("slugOf accepts a full id or a slug", () => {
  expect(slugOf("9001-sandbox-tap")).toBe("sandbox-tap");
  expect(slugOf("sandbox-tap")).toBe("sandbox-tap");
});

test("openGame fails clearly for an unknown game", async ({ page }) => {
  await expect(openGame(page, "0-no-such-game")).rejects.toThrow("no game");
});

test("scripted taps and multi-touch reach each seat, with a clean console and no network", async ({
  page,
}) => {
  const watch = watchConsole(page);
  await openAndStart(page, "9001-sandbox-tap");
  await waitForPlaying(page);

  // The top seat is mirrored, so its centre is still the centre of its own region.
  const top = await seatPoint(page, "p2");
  const bottom = await seatPoint(page, "p1");
  expect(top.y).toBeLessThan(bottom.y);

  await runScript(page, [
    { kind: "tap", seat: "p1" },
    { kind: "tap", seat: "p2" },
    { kind: "taps", seat: "p1", count: 2 },
    {
      kind: "multi",
      fingers: [
        { seat: "p1", at: [0.25, 0.5] },
        { seat: "p1", at: [0.75, 0.5] },
        { seat: "p2", at: [0.5, 0.25] },
      ],
    },
  ]);
  await expect(page.getByTestId("taps-p1")).toHaveText("5");
  await expect(page.getByTestId("taps-p2")).toHaveText("2");
  await shot(page, "helpers-scripted-touch.png");
  watch.assertClean();
  watch.stop();
});

test("a drag leaves no finger behind", async ({ page }) => {
  await openAndStart(page, "sandbox-tap");
  await waitForPlaying(page);
  await runScript(page, [
    { kind: "drag", seat: "p1", from: [0.2, 0.8], to: [0.8, 0.2], moves: 5 },
    { kind: "drag", seat: "p2", from: [0.2, 0.8], to: [0.8, 0.2], moves: 5 },
  ]);
  await expect(page.getByTestId("zone-p1")).toHaveAttribute("data-pointers", "0");
  await expect(page.getByTestId("zone-p2")).toHaveAttribute("data-pointers", "0");
  await expect(page.getByTestId("zone-p1")).toHaveAttribute("data-downs", "1");
  await expect(page.getByTestId("zone-p2")).toHaveAttribute("data-downs", "1");
});

test("vs Bot: waitForResult returns the round result and reads the scores", async ({ page }) => {
  await openGame(page, "sandbox-tap");
  await startGame(page, { mode: "bot", level: 1 });
  await waitForPlaying(page);
  await runScript(page, [{ kind: "taps", seat: "p1", count: 10 }]);
  const result = await waitForResult(page, { until: "round", timeoutMs: 10_000 });
  expect(result.mode).toBe("bot");
  expect(["round-end", "match-end"]).toContain(result.phase);
  expect(result.scores?.p1).toBe(1);
  expect((await readMatch(page)).round).toBe(1);
});

test("waitForResult times out with the phase it was stuck in", async ({ page }) => {
  await openAndStart(page, "sandbox-tap");
  await expect(waitForResult(page, { timeoutMs: 1_000 })).rejects.toThrow(
    /no match result within 1000 ms \(last seen: (countdown|playing), round 1\)/,
  );
});

test("watchConsole reports page errors and requests that leave the app", async ({ page }) => {
  const watch = watchConsole(page, { ignore: [/ignored noise/] });
  await page.goto("/");
  await page.evaluate(() => {
    console.error("ignored noise");
    console.error("real problem");
    setTimeout(() => {
      throw new Error("late failure");
    }, 0);
  });
  await page.route("https://example.invalid/**", (route) => route.abort());
  await page.evaluate(() => fetch("https://example.invalid/x").catch(() => undefined));
  await expect.poll(() => watch.errors.length).toBeGreaterThanOrEqual(2);
  expect(watch.errors.join("\n")).toContain("real problem");
  expect(watch.errors.join("\n")).toContain("late failure");
  expect(watch.errors.join("\n")).not.toContain("ignored noise");
  expect(watch.external).toEqual(["https://example.invalid/x"]);
  expect(() => watch.assertClean()).toThrow("the page was not clean");
  watch.stop();
});
