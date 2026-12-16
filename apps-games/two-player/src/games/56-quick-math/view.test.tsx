import { afterEach, describe, expect, it } from "vitest";
import { click, type Harness, mountApp, settle } from "../../../test/helpers";
import type { GameEntry } from "../../catalog";
import { game } from "./index";

const entry: GameEntry = {
  id: 56,
  slug: "quick-math",
  name: "Quick Math",
  archetype: "RT",
  minTouchPoints: 2,
  hasBot: true,
  batch: 1,
  blurb: "test",
  rules: "test",
  load: async () => ({ game }),
};

let app: Harness | null = null;
afterEach(() => {
  app = null;
  document.body.replaceChildren();
});

const q = (id: string): HTMLElement | null =>
  app?.host.querySelector<HTMLElement>(`[data-testid='${id}']`) ?? null;

const play = async (
  mode: "friend" | "bot",
  level: 1 | 2 | 3 | null = null,
  options: { reduced?: boolean; frames?: number } = {},
) => {
  app = await mountApp({
    games: [entry],
    ...(options.reduced ? { systemReducedMotion: () => true } : {}),
  });
  app.services.router.push("play", { slug: "quick-math", mode, level, seed: 4 });
  await settle();
  await settle();
  app.frames(options.frames ?? 200);
  await settle();
  return app;
};

const solve = (text: string): number => {
  const [a, op, b] = text.split(" ");
  const x = Number(a);
  const y = Number(b);
  return op === "+" ? x + y : op === "-" ? x - y : x * y;
};
const options = (seat: "p1" | "p2"): number[] =>
  [0, 1, 2].map((i) => Number(q(`qm-pill-${seat}-${i}`)?.textContent?.replace(/\D/g, "")));
const correctIndex = (seat: "p1" | "p2"): number =>
  options(seat).indexOf(solve(q(`qm-expr-${seat}`)?.dataset.text ?? ""));
const press = (seat: "p1" | "p2", index: number): void => {
  q(`qm-pill-${seat}-${index}`)?.dispatchEvent(
    new PointerEvent("pointerdown", { bubbles: true, cancelable: true, pointerId: 1 }),
  );
};
const points = (seat: "p1" | "p2"): number => Number(q(`qm-score-${seat}`)?.dataset.points);

describe("quick math view: vs Friend", () => {
  it("shows the same sum in both seats, the top copy turned, with three pills each", async () => {
    await play("friend");
    expect(
      app?.host.querySelector("[data-seat='p2'] .duo-face--p2 [data-testid='qm-p2']"),
    ).not.toBeNull();
    expect(q("qm-expr-p1")?.dataset.text).toBe(q("qm-expr-p2")?.dataset.text);
    expect(options("p1")).toEqual(options("p2"));
    expect(app?.host.querySelectorAll("[data-testid^='qm-pill-']")).toHaveLength(6);
    expect(correctIndex("p1")).toBeGreaterThanOrEqual(0);
  });

  it("scores for a right answer and shows the tick and the plus one", async () => {
    await play("friend");
    press("p1", correctIndex("p1"));
    await settle();
    expect(points("p1")).toBe(1);
    expect(q(`qm-pill-p2-${correctIndex("p2")}`)?.dataset.state).toBe("right");
    expect(q("qm-plus-p1")?.textContent).toBe("+1");
    expect(q("qm-result-p1")?.textContent).toContain("Correct");
  });

  it("gives the rival the point for a wrong answer and marks the cross", async () => {
    await play("friend");
    const right = correctIndex("p2");
    const wrong = [0, 1, 2].find((i) => i !== right) ?? 0;
    press("p2", wrong);
    await settle();
    expect(points("p1")).toBe(1);
    expect(points("p2")).toBe(0);
    expect(q(`qm-pill-p1-${wrong}`)?.dataset.state).toBe("wrong");
    expect(q("qm-result-p1")?.textContent).toContain("Rival slipped");
  });

  it("closes the question for both seats on the first answer and deals the next one", async () => {
    await play("friend");
    const first = q("qm-p1")?.dataset.index;
    press("p1", correctIndex("p1"));
    await settle();
    press("p2", correctIndex("p2"));
    await settle();
    expect(points("p2")).toBe(0);
    app?.frames(60);
    await settle();
    expect(q("qm-p1")?.dataset.index).not.toBe(first);
    expect(q("qm-p1")?.dataset.phase).toBe("open");
  });

  it("answers from the keyboard with a click that has no pointer behind it", async () => {
    await play("friend");
    click(q(`qm-pill-p1-${correctIndex("p1")}`));
    await settle();
    expect(points("p1")).toBe(1);
  });

  it("drops a question nobody answers in eight seconds without points", async () => {
    await play("friend");
    app?.frames(500);
    await settle();
    expect(q("qm-result-p1")?.textContent).toBe("Too slow");
    expect(points("p1") + points("p2")).toBe(0);
    expect(q("qm-timer-p1")?.dataset.left).toBe("0");
  });

  it("ends the match at ten points and plays the tap sound", async () => {
    await play("friend");
    for (let i = 0; i < 10; i += 1) {
      press("p1", correctIndex("p1"));
      await settle();
      app?.frames(55);
      await settle();
    }
    expect(q("match")?.dataset.phase).toBe("round-end");
    app?.frames(130);
    await settle();
    expect(q("match")?.dataset.phase).toBe("match-end");
    expect(points("p1")).toBe(10);
    expect(app?.audioPlayed).toContain("tap");
  });

  it("hides the sum during the countdown", async () => {
    await play("friend", null, { frames: 10 });
    expect(q("match")?.dataset.phase).toBe("countdown");
    expect(q("qm-expr-p1")?.dataset.text).toBe("");
    expect((q("qm-pill-p1-0") as HTMLButtonElement).disabled).toBe(true);
  });
});

describe("quick math view: vs Bot", () => {
  it("disables the bot's pills and lets it answer through the core", async () => {
    await play("bot", 3);
    expect((q("qm-pill-p2-0") as HTMLButtonElement).disabled).toBe(true);
    expect(q("zone-p2")?.dataset.disabled).toBe("true");
    app?.frames(240);
    await settle();
    expect(points("p1") + points("p2")).toBeGreaterThan(0);
    expect(Number(q("qm-p1")?.dataset.index)).toBeGreaterThan(1);
  });

  it("takes a human answer in a bot match", async () => {
    await play("bot", 1);
    press("p1", correctIndex("p1"));
    await settle();
    expect(points("p1")).toBe(1);
  });
});

describe("quick math view: reduced motion", () => {
  it("marks the seat as still and keeps working", async () => {
    await play("friend", null, { reduced: true });
    expect(q("qm-p1")?.className).toContain("qm--still");
    press("p1", correctIndex("p1"));
    await settle();
    expect(points("p1")).toBe(1);
  });
});
