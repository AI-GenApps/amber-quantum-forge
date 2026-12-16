import { findTrios, isTrio } from "@web-games/two-player-core/games/7-tri-match";
import { afterEach, describe, expect, it } from "vitest";
import { type Harness, mountApp, settle } from "../../../test/helpers";
import type { GameEntry } from "../../catalog";
import { game } from "./index";
import { CLAIM_H, FRAME, STATUS_H, tableLayout } from "./layout";

const entry: GameEntry = {
  id: 7,
  slug: "tri-match",
  name: "Tri-Match",
  archetype: "RT",
  minTouchPoints: 2,
  hasBot: true,
  batch: 3,
  blurb: "test",
  rules: "test",
  load: async () => ({ game }),
};

let app: Harness | null = null;
afterEach(() => {
  app = null;
  document.body.replaceChildren();
});

type Seat = "p1" | "p2";
const q = (id: string): HTMLElement | null =>
  app?.host.querySelector<HTMLElement>(`[data-testid='${id}']`) ?? null;
const press = (el: Element | null, pointerId = 1): void => {
  if (!el) throw new Error("nothing to press");
  el.dispatchEvent(new PointerEvent("pointerdown", { bubbles: true, cancelable: true, pointerId }));
  el.dispatchEvent(new PointerEvent("pointerup", { bubbles: true, cancelable: true, pointerId }));
};
const claim = (seat: Seat): void => press(q(`tm-claim-${seat}`));
const card = (seat: Seat, index: number): HTMLElement | null => q(`tm-card-${seat}-${index}`);
const table = (seat: Seat): number[] =>
  Array.from(app?.host.querySelectorAll(`[data-testid^='tm-card-${seat}-']`) ?? []).map((el) =>
    Number((el as HTMLElement).dataset.card),
  );
const score = (seat: Seat, who: "mine" | "rival" = "mine"): number =>
  Number(q(`tm-score-${seat}`)?.dataset[who]);

/** Table indexes of a trio, and of a trio-free triple, on the table as drawn. */
const trio = (): readonly number[] => findTrios(table("p1"))[0] ?? [];
const nonTrio = (): number[] => {
  const cards = table("p1");
  for (let i = 0; i < cards.length; i += 1)
    for (let j = i + 1; j < cards.length; j += 1)
      for (let k = j + 1; k < cards.length; k += 1)
        if (!isTrio(cards[i] as number, cards[j] as number, cards[k] as number)) return [i, j, k];
  return [0, 1, 2];
};

const play = async (
  mode: "friend" | "bot",
  level: 1 | 2 | 3 | null = null,
  options: { reduced?: boolean; frames?: number } = {},
) => {
  app = await mountApp({
    games: [entry],
    ...(options.reduced ? { systemReducedMotion: () => true } : {}),
  });
  app.services.router.push("play", { slug: "tri-match", mode, level, seed: 4 });
  for (let i = 0; i < 20 && !q("match"); i += 1) await settle();
  await settle();
  app.frames(options.frames ?? 190);
  await settle();
  return app;
};

describe("tri-match view: vs Friend", () => {
  it("gives each seat its own upright copy of the same 12 cards and its own Claim button", async () => {
    const harness = await play("friend");
    expect(q("match")?.dataset.phase).toBe("playing");
    expect(
      harness.host.querySelector("[data-seat='p2'] .duo-face--p2 [data-testid='tm-p2']"),
    ).not.toBeNull();
    expect(
      harness.host.querySelector("[data-seat='p1'] .duo-face--p1 [data-testid='tm-p1']"),
    ).not.toBeNull();
    expect(table("p1")).toHaveLength(12);
    expect(table("p2")).toEqual(table("p1"));
    expect(q("tm-claim-p1")?.textContent).toContain("Claim");
    expect(q("tm-claim-p2")?.textContent).toContain("Claim");
    expect(q("tm-status-p1")?.textContent).toContain("Press Claim first");
    expect((card("p1", 0) as HTMLButtonElement).disabled).toBe(true);
    // every card paints one to three shapes
    expect(card("p1", 0)?.querySelectorAll("path").length).toBeGreaterThanOrEqual(1);
  });

  it("claim then three cards that make a trio: +1, the cards are replaced, the table reopens", async () => {
    await play("friend");
    const set = trio();
    expect(set).toHaveLength(3);
    const before = table("p1");
    claim("p1");
    await settle();
    expect(q("tm-p1")?.dataset.claim).toBe("p1");
    expect(q("tm-p2")?.dataset.claim).toBe("p1");
    expect(q("tm-claim-p2")?.textContent).toContain("Their claim");
    expect((card("p2", 0) as HTMLButtonElement).disabled).toBe(true);
    expect(q("tm-status-p1")?.textContent).toContain("Pick three cards");
    for (const index of set) {
      press(card("p1", index));
      await settle();
    }
    // the same picks are framed on both copies while the claim is open
    expect(score("p1")).toBe(1);
    expect(score("p2", "rival")).toBe(1);
    expect(q("tm-status-p1")?.textContent).toContain("found a trio");
    expect(table("p1")).toHaveLength(12);
    expect(table("p1")).not.toEqual(before);
    expect(table("p2")).toEqual(table("p1"));
    expect(q("tm-p1")?.dataset.claim).toBe("none");
    expect(app?.audioPlayed).toContain("score");
  });

  it("frames the picked cards on both copies and lets a second tap take a pick back", async () => {
    await play("friend");
    claim("p2");
    await settle();
    press(card("p2", 3));
    await settle();
    expect(card("p2", 3)?.dataset.picked).toBe("p2");
    expect(card("p1", 3)?.dataset.picked).toBe("p2");
    press(card("p2", 3));
    await settle();
    expect(card("p1", 3)?.dataset.picked).toBe("none");
  });

  it("a group that is not a trio costs the claimant a point (never below 0) and locks the table", async () => {
    await play("friend");
    const set = trio();
    claim("p1");
    await settle();
    for (const index of set) press(card("p1", index));
    await settle();
    expect(score("p1")).toBe(1);
    app?.frames(60);
    await settle();
    claim("p2");
    await settle();
    for (const index of nonTrio()) press(card("p2", index));
    await settle();
    expect(score("p2")).toBe(0);
    expect(q("tm-status-p2")?.textContent).toContain("missed");
    expect(q("tm-claim-p1")?.textContent).toContain("Wait");
    expect((q("tm-claim-p1") as HTMLButtonElement).disabled).toBe(true);
    app?.frames(40);
    await settle();
    expect(q("tm-claim-p1")?.textContent).toContain("Claim");
    claim("p1");
    await settle();
    for (const index of nonTrio()) press(card("p1", index));
    await settle();
    expect(score("p1")).toBe(0);
  });

  it("the first press wins: the other seat's Claim is ignored while a claim is open", async () => {
    await play("friend");
    claim("p1");
    await settle();
    claim("p2");
    await settle();
    expect(q("tm-p2")?.dataset.claim).toBe("p1");
  });

  it("counts the 4 seconds on a ring and drops an unfinished claim for a point", async () => {
    await play("friend");
    claim("p1");
    await settle();
    expect(q("tm-ring-p1")?.dataset.left).toBe("240");
    app?.frames(120);
    await settle();
    expect(Number(q("tm-ring-p1")?.dataset.left)).toBeLessThan(130);
    app?.frames(130);
    await settle();
    expect(q("tm-p1")?.dataset.claim).toBe("none");
    expect(q("tm-status-p1")?.textContent).toContain("missed");
  });

  it("ignores a second finger in a seat while the first is still down", async () => {
    await play("friend");
    claim("p1");
    await settle();
    const first = card("p1", 0);
    const second = card("p1", 1);
    first?.dispatchEvent(
      new PointerEvent("pointerdown", { bubbles: true, cancelable: true, pointerId: 7 }),
    );
    second?.dispatchEvent(
      new PointerEvent("pointerdown", { bubbles: true, cancelable: true, pointerId: 8 }),
    );
    await settle();
    expect(card("p1", 0)?.dataset.picked).toBe("p1");
    expect(card("p1", 1)?.dataset.picked).toBe("none");
    first?.dispatchEvent(new PointerEvent("pointerup", { bubbles: true, pointerId: 7 }));
    press(second, 8);
    await settle();
    expect(card("p1", 1)?.dataset.picked).toBe("p1");
  });

  it("answers a keyboard click on a card too", async () => {
    await play("friend");
    claim("p1");
    await settle();
    card("p1", 5)?.click();
    await settle();
    expect(card("p1", 5)?.dataset.picked).toBe("p1");
  });
});

describe("tri-match view: vs Bot", () => {
  it("disables the bot's Claim and cards, and the bot claims and scores through the core", async () => {
    await play("bot", 3);
    expect(q("zone-p2")?.dataset.disabled).toBe("true");
    expect((q("tm-claim-p2") as HTMLButtonElement).disabled).toBe(true);
    let claimed = false;
    for (let i = 0; i < 40 && !claimed; i += 1) {
      app?.frames(30);
      await settle();
      claimed = q("tm-p1")?.dataset.claim === "p2" || score("p1", "rival") > 0;
    }
    expect(claimed).toBe(true);
    for (let i = 0; i < 20 && score("p1", "rival") === 0; i += 1) {
      app?.frames(30);
      await settle();
    }
    expect(score("p1", "rival")).toBeGreaterThanOrEqual(1);
  });

  it("takes a human claim in a bot match and the bot waits while the human holds it", async () => {
    await play("bot", 1);
    claim("p1");
    await settle();
    app?.frames(100);
    await settle();
    expect(q("tm-p2")?.dataset.claim).toBe("p1");
    const set = trio();
    for (const index of set) press(card("p1", index));
    await settle();
    expect(score("p1")).toBe(1);
    expect(card("p2", 0)?.hasAttribute("disabled")).toBe(true);
  });
});

describe("tri-match view: motion and layout", () => {
  it("marks the seats as still when reduced motion is on, and keeps working", async () => {
    await play("friend", null, { reduced: true });
    expect(q("tm-p1")?.classList.contains("tm--still")).toBe(true);
    claim("p1");
    await settle();
    expect(q("tm-p1")?.dataset.claim).toBe("p1");
  });

  it("keeps every card at least 44 points wide, from 12 to 21 cards, on a 390 by 380 seat", () => {
    for (const cards of [12, 15, 18, 21]) {
      const layout = tableLayout(cards, 390, 380);
      expect(layout.cols).toBe(Math.ceil(cards / 3));
      expect(layout.cardW).toBeGreaterThanOrEqual(44);
      expect(layout.cols * layout.cardW + (layout.cols - 1) * 6).toBeLessThanOrEqual(390);
      expect(3 * layout.cardH + 2 * 6 + STATUS_H + CLAIM_H + FRAME).toBeLessThanOrEqual(380);
    }
  });
});
