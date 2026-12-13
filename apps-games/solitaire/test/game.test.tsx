import { createMemoryAdapter } from "@web-games/kit";
import {
  isWon,
  klondikeOptions,
  legalMoves,
  newGame,
  playMove,
  type Session,
  startSession,
  winnableDeal,
} from "@web-games/solitaire-core";
import { certifiedSolution } from "@web-games/solitaire-core/certified";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { toSavedGame } from "../src/game/engine";
import { byText, click, flush, type Mounted, mount, pointer, seedSave } from "./helpers";

let current: Mounted | null = null;
const restore: Array<() => void> = [];

beforeEach(() => {
  // happy-dom has no layout; give every element a phone-sized box so the table renders.
  for (const [prop, value] of [
    ["clientWidth", 390],
    ["clientHeight", 640],
  ] as const) {
    const original = Object.getOwnPropertyDescriptor(HTMLElement.prototype, prop);
    Object.defineProperty(HTMLElement.prototype, prop, { configurable: true, get: () => value });
    restore.push(() => {
      if (original) Object.defineProperty(HTMLElement.prototype, prop, original);
      else Reflect.deleteProperty(HTMLElement.prototype, prop);
    });
  }
});

afterEach(() => {
  current?.unmount();
  current = null;
  document.body.replaceChildren();
  for (const undo of restore.splice(0)) undo();
});

const num = (host: ParentNode, id: string): string =>
  host.querySelector(`[data-testid=${id}]`)?.textContent ?? "";

/** A tap is a pointer press and release in the same spot. */
const tap = async (el: Element | null): Promise<void> => {
  if (!el) throw new Error("tap target missing");
  const { act } = await import("preact/test-utils");
  await act(() => pointer(el, "pointerdown", 40, 40));
  await act(() => pointer(el, "pointerup", 40, 40));
};

const startGame = async (settings: Record<string, unknown> = {}, seed = 1234) => {
  const adapter = createMemoryAdapter();
  current = await mount({ adapter, settings });
  const app = current;
  await click(app.host.querySelector("[data-testid=tile-klondike]"));
  await click(app.host.querySelector("[data-name=draw] [data-value='1']"));
  const input = app.host.querySelector("[data-testid=deal-number]") as HTMLInputElement;
  input.value = String(seed);
  input.dispatchEvent(new Event("input", { bubbles: true }));
  await flush();
  await click(byText(app.host, "button", "Play"));
  await flush();
  return app;
};

describe("playing a deal", () => {
  it("renders a full table with controls", async () => {
    const app = await startGame();
    expect(app.host.querySelectorAll("[data-card]")).toHaveLength(52);
    for (const id of ["undo", "redo", "hint", "menu"]) {
      expect(app.host.querySelector(`[data-testid=control-${id}]`)).not.toBeNull();
    }
    expect(app.host.querySelector("[data-testid=control-undo]")?.hasAttribute("disabled")).toBe(
      true,
    );
  });

  it("draws from the stock with a tap, then undoes and redoes it", async () => {
    const app = await startGame();
    const stock = app.host.querySelector("[data-slot=stock]") as HTMLElement;
    const state = newGame({ options: klondikeOptions(1), seed: 1234 });
    expect(state.stock.length).toBe(24);
    await tap(stock);
    await flush();
    expect(num(app.host, "moves")).toContain("1");
    await click(app.host.querySelector("[data-testid=control-undo]"));
    expect(num(app.host, "moves")).toContain("0");
    expect(app.host.querySelector("[data-testid=control-redo]")?.hasAttribute("disabled")).toBe(
      false,
    );
    await click(app.host.querySelector("[data-testid=control-redo]"));
    expect(num(app.host, "moves")).toContain("1");
  });

  it("shows a hint and counts it", async () => {
    const app = await startGame();
    await click(app.host.querySelector("[data-testid=control-hint]"));
    expect(app.host.querySelector("[data-testid=hint-text]")?.textContent?.length).toBeGreaterThan(
      3,
    );
    expect(app.host.querySelector(".card--hint, .slot--hint")).not.toBeNull();
  });

  it("opens the menu and restarts the deal", async () => {
    const app = await startGame();
    await tap(app.host.querySelector("[data-slot=stock]"));
    await click(app.host.querySelector("[data-testid=control-menu]"));
    await click(byText(document.body, "button", "Restart this deal"));
    await click(
      Array.from(document.body.querySelectorAll("button")).find(
        (b) => b.textContent === "Restart",
      ) ?? null,
    );
    await flush();
    expect(num(app.host, "moves")).toContain("0");
  });

  it("autosaves the move log so a reload resumes the same position", async () => {
    const app = await startGame();
    await tap(app.host.querySelector("[data-slot=stock]"));
    await app.env.profile.flush();
    const saved = app.env.profile.get().games.klondike;
    expect(saved?.seed).toBe(1234);
    expect(saved?.moves.length).toBeGreaterThan(0);
    const adapter = app.adapter;
    app.unmount();
    current = await mount({ adapter });
    await click(byText(current.host, "button", "Continue"));
    await flush();
    expect(num(current.host, "moves")).toContain("1");
    expect(num(current.host, "deal-seed")).toContain("1234");
  });
});

describe("finishing a deal", () => {
  const nearlyWon = () => {
    const deal = winnableDeal(klondikeOptions(1), 0);
    if (!deal) throw new Error("no winnable deal");
    const solution = certifiedSolution(deal) ?? [];
    let session: Session = startSession(deal);
    for (const m of solution.slice(0, solution.length - 1)) {
      session = playMove(session, m) as Session;
    }
    return { deal, solution, saved: toSavedGame(session, 120, null) };
  };

  it("auto-completes the last moves and opens the win sheet with stars", async () => {
    const { saved } = nearlyWon();
    const adapter = createMemoryAdapter();
    await seedSave(adapter, {
      onboardingDone: true,
      settings: { autoMove: false, autoComplete: false, reducedMotion: true },
      games: { klondike: saved, spider: null, freecell: null },
    });
    current = await mount({ adapter });
    await click(byText(current.host, "button", "Continue"));
    await flush();
    await click(current.host.querySelector("[data-testid=control-auto]"));
    await act200();
    expect(current.host.querySelector("[data-testid=win-moves]")).not.toBeNull();
    expect(
      current.host.querySelector("[data-testid=win-stars] [aria-label$='of 3 stars']"),
    ).not.toBeNull();
  });

  it("recognises a won position from core", () => {
    const { deal, solution } = nearlyWon();
    let session = startSession(deal);
    for (const m of solution) session = playMove(session, m) as Session;
    expect(isWon(session.state)).toBe(true);
    expect(legalMoves(session.state)).toBeDefined();
  });
});

describe("double tap", () => {
  /** Deal 0 of the winnable list after 20 certified moves: column 4 ends in a card that only fits the foundation, and the card under it can then move on. */
  const resumeAtStep20 = async () => {
    const deal = winnableDeal(klondikeOptions(1), 0);
    if (!deal) throw new Error("no winnable deal");
    let session: Session = startSession(deal);
    for (const m of (certifiedSolution(deal) ?? []).slice(0, 20)) {
      session = playMove(session, m) as Session;
    }
    const adapter = createMemoryAdapter();
    await seedSave(adapter, {
      onboardingDone: true,
      settings: { autoMove: false, autoComplete: false, reducedMotion: true },
      games: { klondike: toSavedGame(session, 60, null), spider: null, freecell: null },
    });
    current = await mount({ adapter });
    await click(byText(current.host, "button", "Continue"));
    await flush();
    return current;
  };

  const column = (host: ParentNode, pile: string): HTMLElement[] =>
    Array.from(host.querySelectorAll<HTMLElement>(`[data-pile=${pile}]`)).sort(
      (a, b) => Number(a.dataset.index) - Number(b.dataset.index),
    );

  it("moves exactly one card when the first tap already commits", async () => {
    const app = await resumeAtStep20();
    expect(num(app.host, "moves")).toBe("20");
    const cards = column(app.host, "t4");
    await tap(cards[cards.length - 1] ?? null);
    await tap(cards[cards.length - 2] ?? null);
    await flush();
    expect(num(app.host, "moves")).toBe("21");
  });

  it("still treats a later tap on the same column as a new tap", async () => {
    const app = await resumeAtStep20();
    const cards = column(app.host, "t4");
    const now = vi.spyOn(Date, "now");
    now.mockReturnValue(1_000);
    await tap(cards[cards.length - 1] ?? null);
    now.mockReturnValue(5_000);
    await tap(cards[cards.length - 2] ?? null);
    now.mockRestore();
    await flush();
    expect(num(app.host, "moves")).toBe("22");
  });
});

const act200 = async (): Promise<void> => {
  const { act } = await import("preact/test-utils");
  await act(async () => {
    await new Promise((resolve) => setTimeout(resolve, 1500));
  });
};
