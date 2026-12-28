import { createRng } from "@web-games/kit";
import { core, FACES, QUESTIONS } from "@web-games/two-player-core/games/2-mystery-faces";
import { createMatchRunner } from "@web-games/two-player-core/match";
import { act } from "preact/test-utils";
import { afterEach, describe, expect, it } from "vitest";
import {
  type Harness,
  game as makeEntry,
  mountApp,
  settle as rawSettle,
} from "../../../test/helpers";
import { game } from "./index";

type SeatId = "p1" | "p2";
const SEED = 3;
let app: Harness | null = null;
afterEach(() => {
  app = null;
  document.body.replaceChildren();
});

const settle = (): Promise<void> => act(async () => rawSettle());
const frames = (count: number): void => {
  void act(() => {
    app?.frames(count);
  });
};
const q = (id: string): HTMLElement | null =>
  app?.host.querySelector<HTMLElement>(`[data-testid='${id}']`) ?? null;
const press = async (id: string): Promise<void> => {
  const el = q(id);
  if (!el) throw new Error(`no ${id}`);
  void act(() => (el as HTMLButtonElement).click());
  await settle();
};
const disabled = (id: string): boolean => (q(id) as HTMLButtonElement | null)?.disabled ?? true;
const faceOf = (seat: SeatId): string | null => q(`mf-${seat}`)?.getAttribute("data-face") ?? null;
const handOver = async (): Promise<void> => {
  expect(q("pass-device")).not.toBeNull();
  await press("pass-device-ready");
  expect(q("pass-device")).toBeNull();
};

/** Round one's grid layout, from a second runner on the same seed (a test may read the whole state). */
const layout = (): readonly number[] => {
  const runner = createMatchRunner({
    core,
    seed: SEED,
    mode: "friend",
    level: 3,
    makeRng: createRng,
  });
  runner.begin();
  const state = runner.state().game;
  if (!state) throw new Error("no state");
  return state.layout;
};

const play = async (
  mode: "friend" | "bot",
  level: 1 | 2 | 3 | null = null,
  reduced = false,
): Promise<Harness> => {
  const entry = makeEntry(2, "OT", {
    slug: "mystery-faces",
    name: "Mystery Faces",
    load: async () => ({ game }),
  });
  app = await mountApp({
    sandbox: [entry],
    ...(reduced ? { systemReducedMotion: () => true } : {}),
  });
  app.services.router.push("play", { slug: "mystery-faces", mode, level, seed: SEED });
  await settle();
  await settle();
  frames(200);
  await settle();
  return app;
};

describe("Mystery Faces view, vs Friend", () => {
  it("shows the first seat its table and covers the other half, the top copy turned half a turn", async () => {
    await play("friend");
    expect(faceOf("p1")).toBe("play");
    expect(faceOf("p2")).toBe("cover");
    expect(app?.host.querySelectorAll("[data-testid^='mf-card-p1-']")).toHaveLength(30);
    expect(app?.host.querySelectorAll("[data-testid^='mf-card-p2-']")).toHaveLength(0);
    expect(q("mf-cover-p2")?.textContent).toContain("Look away");
    expect(
      app?.host.querySelector("[data-seat='p2'] .duo-face--p2 [data-testid='mf-p2']"),
    ).not.toBeNull();
    expect(disabled("mf-confirm-p1")).toBe(true);
  });

  it("plays a round: secret picks with hand-offs, a question, the answer, then a right guess", async () => {
    await play("friend");
    const grid = layout();
    const mine = 3;
    const theirs = 7;
    // Seat 1 marks a card (no commit), changes its mind, confirms; the device is passed.
    await press("mf-card-p1-9");
    expect(q("mf-card-p1-9")?.getAttribute("data-state")).toBe("marked");
    await press(`mf-card-p1-${mine}`);
    expect(q("mf-card-p1-9")?.getAttribute("data-state")).toBe("lit");
    await press("mf-confirm-p1");
    await handOver();
    expect(faceOf("p1")).toBe("cover");
    expect(app?.host.querySelectorAll("[data-testid^='mf-card-p1-']")).toHaveLength(0);

    await press(`mf-card-p2-${theirs}`);
    await press("mf-confirm-p2");
    await handOver();

    // Seat 1 asks "Wears a hat?" and sees the true answer about seat 2's face.
    expect(q("mf-secret-p1")?.getAttribute("data-face")).toBe(String(grid[mine]));
    await press("mf-ask-p1");
    expect(q("mf-sheet-p1")).not.toBeNull();
    await press("mf-q-p1-0");
    const truth = (FACES[grid[theirs] as number] as (typeof FACES)[number]).hat;
    expect(q("mf-answer-p1")?.getAttribute("data-answer")).toBe(truth ? "yes" : "no");
    expect(q("mf-status-p1")?.textContent).toBe(QUESTIONS[0]?.label);
    const out = app?.host.querySelectorAll("[data-testid^='mf-card-p1-'][data-state='out']").length;
    expect(out).toBe(FACES.filter((f) => f.hat !== truth).length);
    await press("mf-done-p1");
    await handOver();

    // Seat 2 sees what was asked about its face, then guesses seat 1's secret face.
    expect(q("mf-detail-p2")?.textContent).toContain(`asked: ${QUESTIONS[0]?.label}`);
    await press("mf-guess-p2");
    await press(`mf-card-p2-${mine}`);
    expect(q("mf-guess-bar-p2")).not.toBeNull();
    await press("mf-guess-yes-p2");
    expect(faceOf("p1")).toBe("over");
    expect(q("mf-status-p2")?.textContent).toBe("Blue found Red's face!");
    expect(q("mf-status-p1")?.textContent).toBe("Blue found Red's face!");
    expect(q("mf-reveal-p1-rival")?.getAttribute("data-face")).toBe(String(grid[theirs]));
  });

  it("lets a seat back out of a guess and keeps asked questions crossed out", async () => {
    await play("friend");
    await press("mf-card-p1-0");
    await press("mf-confirm-p1");
    await handOver();
    await press("mf-card-p2-1");
    await press("mf-confirm-p2");
    await handOver();
    await press("mf-guess-p1");
    await press("mf-card-p1-4");
    await press("mf-guess-no-p1");
    expect(q("mf-guess-bar-p1")).toBeNull();
    await press("mf-guess-cancel-p1");
    expect(q("mf-ask-p1")).not.toBeNull();
    await press("mf-ask-p1");
    await press("mf-q-p1-5");
    await press("mf-done-p1");
    await handOver();
    expect(faceOf("p1")).toBe("cover");
    await press("mf-ask-p2");
    await press("mf-q-p2-1");
    await press("mf-done-p2");
    await handOver();
    await press("mf-ask-p1");
    expect(disabled("mf-q-p1-5")).toBe(true);
    expect(disabled("mf-q-p1-0")).toBe(false);
  });
});

describe("Mystery Faces view, vs Bot", () => {
  it("gives the bot's seat no cards and lets the bot pick and ask through the core", async () => {
    const harness = await play("bot", 3);
    expect(faceOf("p2")).toBe("bot");
    expect(app?.host.querySelectorAll("[data-testid^='mf-card-p2-']")).toHaveLength(0);
    expect(q("pass-device")).toBeNull();
    await press("mf-card-p1-5");
    await press("mf-confirm-p1");
    // The bot picks, then the human asks; the bot then answers back with its own question.
    for (let i = 0; i < 60 && !q("mf-ask-p1"); i += 1) {
      harness.frames(30);
      await settle();
    }
    await press("mf-ask-p1");
    await press("mf-q-p1-0");
    await press("mf-done-p1");
    expect(q("mf-bot-p2")?.textContent).toContain("Bot is");
    for (let i = 0; i < 60 && !q("mf-ask-p1"); i += 1) {
      harness.frames(30);
      await settle();
    }
    expect(q("mf-detail-p1")?.textContent).toContain("Bot asked:");
    await press("mf-ask-p1");
    expect(disabled("mf-q-p1-0")).toBe(true);
  });
});

describe("Mystery Faces view, settings", () => {
  it("drops motion under reduced motion", async () => {
    await play("friend", null, true);
    expect(q("mf-p1")?.className).toContain("mf--still");
  });
});
