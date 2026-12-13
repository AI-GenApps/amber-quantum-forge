import { afterEach, describe, expect, it } from "vitest";
import { defaultTraining } from "../../src/save/training-types";
import {
  click,
  createTestEnv,
  type Mounted,
  mountApp,
  type RouteSpec,
  removeAnimate,
} from "../helpers/env";

let mounted: Mounted | null = null;

afterEach(() => {
  mounted?.unmount();
  mounted = null;
  removeAnimate();
  document.body.replaceChildren();
});

const open = async (
  route: RouteSpec,
  design: "classic" | "studio" = "classic",
  training = defaultTraining(),
) => {
  const test = await createTestEnv({
    route,
    save: (base) => ({ ...base, settings: { ...base.settings, appDesign: design }, training }),
  });
  mounted = await mountApp(test.env);
  return { test, root: mounted.container };
};

describe("training hub", () => {
  it("lists the Classic tiers, Progressive, and the Daily with the leaderboard button", async () => {
    const { root } = await open({ name: "training" });
    expect(root.querySelectorAll("[data-tier]")).toHaveLength(5);
    expect(root.querySelector('[data-train-card="progressive"]')?.textContent).toContain(
      "Step 1 of 15",
    );
    expect(root.querySelector("[data-daily-status]")?.getAttribute("data-daily-status")).toBe(
      "open",
    );
    const slot = root.querySelector('[data-slot="daily-leaderboard"]') as HTMLElement | null;
    expect(slot).not.toBeNull();
    expect(slot?.hidden).toBe(false);
    expect(slot?.textContent).toContain("Leaderboard");
  });

  it("shows bests, the progressive step and today's daily result with the streak", async () => {
    const training = {
      classicBest: { easy: 88, hard: 41 },
      progressive: { step: 3, best: 5, lowStreak: 0 },
      daily: {
        lastPlayedDate: "20261210",
        streak: 4,
        results: { "20261210": { accuracy: 75, durationMs: 33_000 } },
        pendingSubmissions: [],
      },
    };
    const { root } = await open({ name: "training" }, "classic", training);
    expect(root.querySelector('[data-tier="easy"]')?.textContent).toContain("Best 88%");
    expect(root.querySelector('[data-tier="medium"]')?.textContent).toContain("Not played yet");
    expect(root.querySelector('[data-train-card="progressive"]')?.textContent).toContain(
      "Step 4 of 15",
    );
    expect(root.querySelector('[data-train-card="progressive"]')?.textContent).toContain(
      "Highest step 6",
    );
    expect(root.querySelector('[data-train-card="daily"]')?.textContent).toContain(
      "Today: 75% in 33s",
    );
    expect(root.querySelector(".ch-train-streak")?.getAttribute("data-streak")).toBe("4");
  });

  it("starts each mode from the hub", async () => {
    const { root, test } = await open({ name: "training" });
    await click(root.querySelector('[data-tier="hard"]'));
    expect(test.router.current.name).toBe("trainingRun");
    expect(test.router.current.params).toEqual({ mode: "classic", tier: "hard" });
  });
});

describe("home entry", () => {
  it("sits below Puzzles on the Classic home and opens the hub", async () => {
    const { root } = await open({ name: "home" });
    const card = root.querySelector("[data-training-card]");
    expect(card).not.toBeNull();
    const nodes = Array.from(root.querySelectorAll(".ch-home-main > *"));
    const puzzles = nodes.findIndex(
      (node) =>
        node.querySelector(".ch-home-mode") !== null && node.classList.contains("ch-home-pair"),
    );
    expect(nodes.indexOf(card as Element)).toBeGreaterThan(puzzles);
    await click(card);
    expect(root.querySelector('[data-screen="training"]')).not.toBeNull();
  });

  it("is on the Studio home too", async () => {
    const { root } = await open({ name: "home" }, "studio");
    const card = root.querySelector("[data-training-card]");
    expect(card).not.toBeNull();
    expect(root.querySelectorAll(".studio-mode")).toHaveLength(3);
    await click(card);
    expect(root.querySelector('[data-screen="training"]')).not.toBeNull();
  });
});
