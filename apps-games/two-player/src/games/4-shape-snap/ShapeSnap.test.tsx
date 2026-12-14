import { correctIndex, TRAY_SIZE } from "@web-games/two-player-core/games/4-shape-snap";
import { afterEach, describe, expect, it } from "vitest";
import { type Harness, mountApp, settle } from "../../../test/helpers";

let app: Harness | null = null;
afterEach(() => {
  app = null;
  document.body.replaceChildren();
});

const entry = {
  id: 4,
  slug: "shape-snap",
  name: "Shape Snap",
  archetype: "RT" as const,
  minTouchPoints: 2,
  hasBot: true,
  batch: 1,
  blurb: "Spot the match first.",
  rules: "Tap the item that matches the card, or the odd one out.",
  load: () => import("./index"),
};

const q = (id: string): HTMLElement | null =>
  app?.host.querySelector<HTMLElement>(`[data-testid='${id}']`) ?? null;
const text = (id: string): string => q(id)?.textContent ?? "";

type Seat = "p1" | "p2";
const readItem = (el: Element | null | undefined) => {
  const glyph = el?.matches("svg") ? el : el?.querySelector("svg");
  const shape = glyph?.getAttribute("data-shape");
  const tint = glyph?.getAttribute("data-tint");
  if (!shape || !tint) throw new Error("item not drawn");
  return { shape, tint, tilt: 0, scale: 1 } as never;
};
/** What a player works out by looking: the card and the tray as drawn, then the right tile. */
const answer = (seat: Seat): number => {
  const card = [...(q(`snap-card-${seat}`)?.querySelectorAll("svg") ?? [])].map(readItem);
  const tray = Array.from({ length: TRAY_SIZE }, (_, i) => readItem(q(`snap-item-${seat}-${i}`)));
  return correctIndex(card as never, tray as never);
};
const tap = (seat: Seat, index: number): void => q(`snap-item-${seat}-${index}`)?.click();
const pips = (seat: Seat, group: "own" | "rival"): number =>
  app?.host.querySelectorAll(
    `[data-testid='snap-pips-${seat}'] .snap-pips__group--${group} [data-on='true']`,
  ).length ?? 0;

const play = async (mode: "friend" | "bot", level: 1 | 2 | 3 | null = null) => {
  app = await mountApp({ games: [entry] });
  app.services.router.push("play", { slug: "shape-snap", mode, level, seed: 9 });
  for (let i = 0; i < 20 && !q("match"); i += 1) await settle();
  await settle();
  app.frames(190);
  await settle();
  app.frames(30);
  await settle();
  return app;
};

describe("4 Shape Snap view", () => {
  it("vs Friend: each seat has the card and the same five tiles, upright and 84 px or larger", async () => {
    const harness = await play("friend");
    expect(harness.host.querySelector("[data-seat='p2'] .duo-face--p2 .snap-tray")).not.toBeNull();
    for (const seat of ["p1", "p2"] as const) {
      expect(q(`snap-card-${seat}`)?.querySelectorAll("svg")).toHaveLength(2);
      for (let i = 0; i < TRAY_SIZE; i += 1) {
        const tile = q(`snap-item-${seat}-${i}`);
        expect(Number.parseInt(tile?.style.width ?? "0", 10)).toBeGreaterThanOrEqual(84);
        expect(tile?.hasAttribute("disabled")).toBe(false);
      }
    }
    expect(answer("p1")).toBe(answer("p2"));
    expect(answer("p1")).toBeGreaterThanOrEqual(0);
  });

  it("vs Friend: the first correct tap wins the card for that seat only", async () => {
    const harness = await play("friend");
    tap("p2", answer("p2"));
    await settle();
    expect(pips("p2", "own")).toBe(1);
    expect(pips("p1", "rival")).toBe(1);
    expect(pips("p1", "own")).toBe(0);
    expect(text("snap-status-p2")).toBe("Got it!");
    expect(text("snap-status-p1")).toBe("Rival got it");
    expect(q(`snap-item-p1-${answer("p1")}`)?.dataset.flash).toBe("true");
    harness.frames(40);
    await settle();
    expect(q("snap-seat-p1")?.dataset.phase).toBe("reveal");
  });

  it("vs Friend: a wrong tap locks that seat out while the rival can still answer", async () => {
    await play("friend");
    const right = answer("p1");
    tap("p1", (right + 1) % TRAY_SIZE);
    await settle();
    expect(text("snap-status-p1")).toBe("Locked out");
    expect(q("snap-item-p1-0")?.hasAttribute("disabled")).toBe(true);
    expect(q("snap-item-p2-0")?.hasAttribute("disabled")).toBe(false);
    tap("p1", right);
    expect(pips("p1", "own")).toBe(0);
    tap("p2", right);
    await settle();
    expect(pips("p2", "own")).toBe(1);
  });

  it("a press that lands on a tile is handled on pointer down", async () => {
    await play("friend");
    q(`snap-item-p1-${answer("p1")}`)?.dispatchEvent(
      new PointerEvent("pointerdown", { bubbles: true, pointerId: 1 }),
    );
    await settle();
    expect(pips("p1", "own")).toBe(1);
  });

  it("vs Bot: the top seat takes no touches and the bot answers by itself", async () => {
    const harness = await play("bot", 3);
    expect(q("zone-p2")?.getAttribute("data-disabled")).toBe("true");
    expect(q("snap-item-p2-0")?.hasAttribute("disabled")).toBe(true);
    expect(text("snap-status-p2")).toBe("Bot is looking");
    harness.frames(240);
    await settle();
    expect(pips("p1", "rival")).toBeGreaterThanOrEqual(1);
    expect(text("snap-status-p2")).not.toBe("");
  });

  it("vs Bot: the player can win a card against the bot", async () => {
    await play("bot", 1);
    tap("p1", answer("p1"));
    await settle();
    expect(pips("p1", "own")).toBe(1);
    expect(text("snap-status-p1")).toBe("Got it!");
  });

  it("shows the card at once when reduced motion is on", async () => {
    app = await mountApp({ games: [entry], systemReducedMotion: () => true });
    app.services.router.push("play", { slug: "shape-snap", mode: "friend", level: null, seed: 9 });
    for (let i = 0; i < 20 && !q("snap-seat-p1"); i += 1) await settle();
    expect(q("snap-seat-p1")?.classList.contains("snap-seat--still")).toBe(true);
    expect(q("snap-card-p1")?.style.opacity).toBe("1");
  });
});
