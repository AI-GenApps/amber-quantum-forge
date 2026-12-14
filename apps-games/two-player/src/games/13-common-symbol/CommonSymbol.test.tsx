import { afterEach, describe, expect, it } from "vitest";
import { type Harness, game as makeEntry, mountApp, settle } from "../../../test/helpers";
import { game } from "./index";

type Seat = "p1" | "p2";
let app: Harness | null = null;
afterEach(() => {
  app = null;
  document.body.replaceChildren();
});

const q = (id: string): HTMLElement | null =>
  app?.host.querySelector<HTMLElement>(`[data-testid='${id}']`) ?? null;
const must = (id: string): HTMLElement => {
  const el = q(id);
  if (!el) throw new Error(`missing ${id}`);
  return el;
};
const text = (id: string): string => q(id)?.textContent ?? "";

/** The symbols of a seat's card as drawn: pool index to name. */
const cardOf = (seat: Seat): Map<number, string> => {
  const map = new Map<number, string>();
  for (const el of must(`cs-card-${seat}`).querySelectorAll<HTMLElement>("[data-symbol]")) {
    if (el.tagName === "BUTTON") {
      map.set(Number(el.dataset.testid?.split("-").pop()), el.dataset.symbol ?? "");
    }
  }
  return map;
};
/** What a player works out by eye: the one symbol both cards show. */
const shared = (): number => {
  const [a, b] = [cardOf("p1"), cardOf("p2")];
  const both = [...a.keys()].filter((symbol) => b.has(symbol));
  if (both.length !== 1) throw new Error(`cards share ${both.length} symbols`);
  return both[0] as number;
};
const wrongFor = (seat: Seat): number => {
  const right = shared();
  const wrong = [...cardOf(seat).keys()].find((symbol) => symbol !== right);
  if (wrong === undefined) throw new Error("no wrong symbol");
  return wrong;
};
const tap = (seat: Seat, symbol: number): void => must(`cs-sym-${seat}-${symbol}`).click();

const entry = makeEntry(13, "RT", {
  slug: "common-symbol",
  name: "Common Symbol",
  minTouchPoints: 2,
  load: async () => ({ game }),
});

const play = async (
  mode: "friend" | "bot",
  level: 1 | 2 | 3 | null = null,
  reduced = false,
): Promise<Harness> => {
  app = await mountApp({
    sandbox: [entry],
    ...(reduced ? { systemReducedMotion: () => true } : {}),
  });
  app.services.router.push("play", { slug: "common-symbol", mode, level, seed: 9 });
  for (let i = 0; i < 20 && !q("cs-p1"); i += 1) await settle();
  app.frames(190);
  await settle();
  return app;
};

describe("13 Common Symbol view", () => {
  it("vs Friend: each seat has its own round card of eight symbols, the top copy turned", async () => {
    await play("friend");
    expect(
      app?.host.querySelector("[data-seat='p2'] .duo-face--p2 [data-testid='cs-p2']"),
    ).not.toBe(null);
    for (const seat of ["p1", "p2"] as const) {
      expect(cardOf(seat).size).toBe(8);
      for (const button of must(`cs-card-${seat}`).querySelectorAll<HTMLElement>("button")) {
        expect(Number.parseFloat(button.style.width)).toBeGreaterThanOrEqual(44);
        expect(button.hasAttribute("disabled")).toBe(false);
      }
    }
    expect(shared()).toBeGreaterThanOrEqual(0);
    expect(text("cs-status-p1")).toBe("Find the match");
  });

  it("vs Friend: the first correct tap scores for that seat and rings the symbol on both cards", async () => {
    const harness = await play("friend");
    const right = shared();
    tap("p2", right);
    await settle();
    expect(text("cs-score-p2")).toBe("1");
    expect(text("cs-rival-p1")).toBe("1");
    expect(text("cs-score-p1")).toBe("0");
    expect(text("cs-status-p2")).toBe("You found it!");
    expect(text("cs-status-p1")).toBe("Rival found it");
    for (const seat of ["p1", "p2"] as const) {
      expect(must(`cs-sym-${seat}-${right}`).classList.contains("cs-sym--match")).toBe(true);
      expect(must(`cs-sym-${seat}-${right}`).textContent).toBe("+1");
    }
    tap("p1", right);
    await settle();
    expect(text("cs-score-p1")).toBe("0");
    harness.frames(60);
    await settle();
    expect(q("cs-p1")?.dataset.phase).toBe("open");
    expect(text("cs-status-p1")).toBe("Find the match");
  });

  it("vs Friend: a wrong tap locks that seat for a second while the rival can still answer", async () => {
    const harness = await play("friend");
    const right = shared();
    tap("p1", wrongFor("p1"));
    await settle();
    expect(text("cs-status-p1")).toBe("Locked out");
    expect(q("cs-card-p1")?.dataset.locked).toBe("true");
    expect(must(`cs-sym-p1-${right}`).hasAttribute("disabled")).toBe(true);
    expect(must(`cs-sym-p2-${right}`).hasAttribute("disabled")).toBe(false);
    tap("p1", right);
    expect(text("cs-score-p1")).toBe("0");
    harness.frames(61);
    await settle();
    expect(q("cs-card-p1")?.dataset.locked).toBe("false");
    tap("p1", right);
    await settle();
    expect(text("cs-score-p1")).toBe("1");
  });

  it("vs Friend: both players can tap at once, a second finger in one seat is ignored", async () => {
    await play("friend");
    const right = shared();
    const down = (seat: Seat, symbol: number, pointerId: number): void => {
      must(`cs-sym-${seat}-${symbol}`).dispatchEvent(
        new PointerEvent("pointerdown", { bubbles: true, pointerId }),
      );
    };
    // Seat 1's first finger lands on a wrong symbol; its second finger on the right one is ignored.
    down("p1", wrongFor("p1"), 21);
    down("p1", right, 22);
    // Seat 2 answers at the same moment with its own finger.
    down("p2", right, 23);
    await settle();
    expect(text("cs-score-p1")).toBe("0");
    expect(text("cs-score-p2")).toBe("1");
  });

  it("vs Bot: the top seat takes no touches and finds the symbol by itself", async () => {
    const harness = await play("bot", 3);
    expect(q("zone-p2")?.getAttribute("data-disabled")).toBe("true");
    expect(must(`cs-sym-p2-${shared()}`).hasAttribute("disabled")).toBe(true);
    expect(text("cs-status-p2")).toBe("Bot is looking");
    harness.frames(400);
    await settle();
    expect(Number(text("cs-score-p2"))).toBeGreaterThanOrEqual(1);
    expect(Number(text("cs-rival-p1"))).toBeGreaterThanOrEqual(1);
  });

  it("vs Bot: the player can beat the easy bot to the symbol", async () => {
    await play("bot", 1);
    tap("p1", shared());
    await settle();
    expect(text("cs-score-p1")).toBe("1");
    expect(text("cs-status-p1")).toBe("You found it!");
    expect(text("cs-status-p2")).toBe("Bot found it");
  });

  it("shows no motion when reduced motion is on", async () => {
    await play("friend", null, true);
    expect(q("cs-p1")?.classList.contains("cs--still")).toBe(true);
  });
});
