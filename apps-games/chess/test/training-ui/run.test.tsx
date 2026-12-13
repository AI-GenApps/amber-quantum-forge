import { compareSquares, squareName } from "@web-games/chess-core";
import { afterEach, describe, expect, it } from "vitest";
import { click, createTestEnv, flush, type Mounted, mountApp, removeAnimate } from "../helpers/env";
import {
  easyTarget,
  erase,
  openRun,
  place,
  rebuild,
  SEED,
  submit,
  targetSquares,
  toReconstruct,
  useSeed,
} from "./helpers";

let mounted: Mounted | null = null;

afterEach(() => {
  mounted?.unmount();
  mounted = null;
  removeAnimate();
  document.body.replaceChildren();
  useSeed(null);
});

const run = async (params: Parameters<typeof openRun>[0], seed: number | null = SEED) => {
  useSeed(seed);
  const opened = await openRun(params);
  mounted = opened.mounted;
  return opened;
};

const pieceSquares = (root: HTMLElement): string[] =>
  Array.from(
    root.querySelectorAll("[data-train-piece]"),
    (el) => el.getAttribute("data-train-piece") ?? "",
  );

describe("memorize phase", () => {
  it("shows the target with a countdown, then clears the board", async () => {
    const { root, test } = await run({ mode: "classic", tier: "easy" });
    const position = easyTarget();
    expect(root.querySelector('[data-run-phase="memorize"]')).not.toBeNull();
    expect(pieceSquares(root)).toHaveLength(position.pieces);
    expect(root.querySelector(".ch-train-timer-value")?.textContent).toBe("15s");
    expect(root.querySelector(".ch-app-nav")).toBeNull();

    await test.time.advance(6_000);
    expect(root.querySelector(".ch-train-timer-value")?.textContent).toBe("9s");
    expect(root.querySelector('[data-run-phase="memorize"]')).not.toBeNull();

    await test.time.advance(9_000);
    await flush();
    expect(root.querySelector('[data-run-phase="reconstruct"]')).not.toBeNull();
    expect(pieceSquares(root)).toHaveLength(0);
  });

  it("starts the rebuild at once from the Ready button, after a short fade", async () => {
    const { root } = await run({ mode: "classic", tier: "easy" });
    const ready = Array.from(root.querySelectorAll("button")).find((b) =>
      b.textContent?.includes("I am ready"),
    );
    await click(ready ?? null);
    await flush();
    expect(root.querySelector('[data-run-phase="reconstruct"]')).not.toBeNull();
  });
});

describe("reconstruct phase", () => {
  it("offers white and black pieces, an eraser and clear; places, erases and clears", async () => {
    const { root } = await run({ mode: "classic", tier: "easy" });
    await toReconstruct(root);
    expect(root.querySelectorAll('[data-color="0"] [data-palette-piece]')).toHaveLength(6);
    expect(root.querySelectorAll('[data-color="1"] [data-palette-piece]')).toHaveLength(6);
    expect(root.querySelector("[data-palette-eraser]")).not.toBeNull();
    const submitButton = () =>
      Array.from(root.querySelectorAll("button")).find((b) => b.textContent?.includes("Submit"));
    expect(submitButton()?.disabled).toBe(true);

    // Tapping before a piece is chosen does nothing.
    await click(root.querySelector('[data-square="e4"]'));
    expect(pieceSquares(root)).toHaveLength(0);

    await place(root, 5, 28);
    expect(pieceSquares(root)).toEqual([squareName(28)]);
    expect(root.querySelector('[data-palette-piece="w5"]')?.getAttribute("aria-pressed")).toBe(
      "true",
    );
    expect(submitButton()?.disabled).toBe(false);

    await click(root.querySelector('[data-palette-piece="b2"]'));
    await click(root.querySelector('[data-square="e4"]'));
    expect(root.querySelector('[data-square="e4"]')?.getAttribute("aria-label")).toContain(
      "black knight",
    );

    await erase(root, 28);
    expect(pieceSquares(root)).toHaveLength(0);
    expect(submitButton()?.disabled).toBe(true);

    await place(root, 1, 8);
    await place(root, 9, 55);
    expect(pieceSquares(root)).toHaveLength(2);
    const clear = Array.from(root.querySelectorAll("button")).find((b) =>
      b.textContent?.includes("Clear board"),
    );
    await click(clear ?? null);
    expect(pieceSquares(root)).toHaveLength(0);
  });
});

describe("analyze phase", () => {
  it("marks every square and reports the accuracy", async () => {
    const { root } = await run({ mode: "classic", tier: "easy" });
    const target = targetSquares(easyTarget().fen);
    const pieces = target
      .map((piece, square) => ({ piece, square }))
      .filter((entry) => entry.piece !== 0);
    await toReconstruct(root);
    const [correct, wrong] = pieces;
    if (!correct || !wrong) throw new Error("fixture needs pieces");
    const swapped = wrong.piece ^ 8;
    const empty = target.indexOf(0);
    await place(root, correct.piece, correct.square);
    await place(root, swapped, wrong.square);
    await place(root, 1, empty);
    await submit(root);

    expect(root.querySelector('[data-run-phase="analyze"]')).not.toBeNull();
    const submitted = Array.from({ length: 64 }, () => 0);
    submitted[correct.square] = correct.piece;
    submitted[wrong.square] = swapped;
    submitted[empty] = 1;
    const expected = compareSquares(target, submitted);
    expect(root.querySelector("[data-accuracy-value]")?.textContent).toBe(`${expected.accuracy}%`);
    expect(
      root
        .querySelector(`[data-square="${squareName(correct.square)}"]`)
        ?.getAttribute("data-status"),
    ).toBe("correct");
    expect(
      root
        .querySelector(`[data-square="${squareName(wrong.square)}"]`)
        ?.getAttribute("data-status"),
    ).toBe("wrong-piece");
    expect(
      root.querySelector(`[data-square="${squareName(empty)}"]`)?.getAttribute("data-status"),
    ).toBe("extra");
    const missing = expected.squares.find((entry) => entry.status === "missing");
    if (missing) {
      const cell = root.querySelector(`[data-square="${squareName(missing.square)}"]`);
      expect(cell?.getAttribute("data-status")).toBe("missing");
      expect(cell?.querySelector("[data-train-ghost]")).not.toBeNull();
    }
    for (const status of ["correct", "wrong-piece", "missing", "extra"]) {
      expect(root.querySelector(`[data-legend="${status}"]`)).not.toBeNull();
    }
    expect(root.querySelectorAll("[data-mark]").length).toBe(expected.squares.length);
  });

  it("flips between the player's board and the target", async () => {
    const { root } = await run({ mode: "classic", tier: "easy" });
    await toReconstruct(root);
    await place(root, 1, 8);
    await submit(root);
    const toggle = root.querySelector<HTMLElement>(".ch-train-toggle");
    expect(toggle?.textContent).toContain("Show target");
    await click(toggle ?? null);
    expect(root.querySelector('[data-train-board="analyze-target"]')).not.toBeNull();
    expect(pieceSquares(root)).toHaveLength(easyTarget().pieces);
    expect(root.querySelector("[data-mark]")).toBeNull();
    await click(toggle ?? null);
    expect(root.querySelector('[data-train-board="analyze"]')).not.toBeNull();
  });

  it("offers next round, retry and back to the hub", async () => {
    const { root, test } = await run({ mode: "classic", tier: "easy" });
    await toReconstruct(root);
    await rebuild(root, targetSquares(easyTarget().fen));
    await submit(root);
    expect(root.querySelector("[data-accuracy-value]")?.textContent).toBe("100%");
    const labels = Array.from(
      root.querySelectorAll(".ch-train-actions button"),
      (b) => b.textContent,
    );
    expect(labels).toEqual(["Next round", "Retry", "Back to hub"]);

    await click(root.querySelectorAll(".ch-train-actions button")[0] ?? null);
    expect(root.querySelector('[data-run-phase="memorize"]')).not.toBeNull();
    expect(test.env.services.store.get().training.classicBest.easy).toBe(100);
  });
});

describe("saving", () => {
  it("saves the Classic best and keeps the higher one", async () => {
    const { root, test } = await run({ mode: "classic", tier: "easy" });
    await toReconstruct(root);
    await place(root, 1, 8);
    await submit(root);
    const first = test.env.services.store.get().training.classicBest.easy;
    expect(first).toBeLessThan(100);
    await click(
      Array.from(root.querySelectorAll("button")).find((b) => b.textContent === "Retry") ?? null,
    );
    await toReconstruct(root);
    await rebuild(root, targetSquares(easyTarget().fen));
    await submit(root);
    expect(test.env.services.store.get().training.classicBest.easy).toBe(100);
  });

  it("moves Progressive up after a high-accuracy round", async () => {
    const { root, test } = await run({ mode: "progressive" });
    const round = test.env.services.store.get().training.progressive;
    expect(round.step).toBe(0);
    const { generateWithCount } = await import("@web-games/chess-core");
    const target = targetSquares(generateWithCount(4, SEED, "easy", 15).fen);
    await toReconstruct(root);
    await rebuild(root, target);
    await submit(root);
    expect(test.env.services.store.get().training.progressive).toEqual({
      step: 1,
      best: 1,
      lowStreak: 0,
    });
    expect(root.querySelector(".ch-train-notes")?.textContent).toContain("Moving up to step 2");
  });

  it("scores the first Daily attempt only and queues it for upload", async () => {
    const { root, test } = await run({ mode: "daily" }, null);
    const { dailyPosition } = await import("@web-games/chess-core");
    const target = targetSquares(dailyPosition("20261210").fen);
    await toReconstruct(root);
    await test.time.advance(12_000);
    await rebuild(root, target);
    await submit(root);
    const { daily } = test.env.services.store.get().training;
    expect(daily.results["20261210"]?.accuracy).toBe(100);
    expect(daily.streak).toBe(1);
    expect(daily.pendingSubmissions).toHaveLength(1);
    expect(daily.pendingSubmissions[0]?.date).toBe("20261210");
    expect(daily.pendingSubmissions[0]?.durationMs).toBeGreaterThanOrEqual(12_000);

    // A replay in the same session is not scored and changes nothing.
    await click(
      Array.from(root.querySelectorAll("button")).find((b) => b.textContent === "Retry") ?? null,
    );
    await toReconstruct(root);
    await place(root, 1, 8);
    await submit(root);
    expect(test.env.services.store.get().training.daily).toEqual(daily);
    expect(root.querySelector(".ch-train-notes")?.textContent).toContain("Practice round");
  });
});

describe("screens", () => {
  it("hides the tab bar during a run and shows it on the hub", async () => {
    const test = await createTestEnv({ route: { name: "training" } });
    mounted = await mountApp(test.env);
    expect(mounted.container.querySelector(".ch-app-nav")).not.toBeNull();
    await click(mounted.container.querySelector('[data-tier="easy"]'));
    expect(mounted.container.querySelector('[data-screen="trainingRun"]')).not.toBeNull();
    expect(mounted.container.querySelector(".ch-app-nav")).toBeNull();
  });
});
