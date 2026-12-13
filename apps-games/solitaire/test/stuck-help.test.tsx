import { readFileSync } from "node:fs";
import { join } from "node:path";
import { createMemoryAdapter } from "@web-games/kit";
import {
  decodeMoves,
  drawMove,
  freecellOptions,
  isStuck,
  klondikeOptions,
  legalMoves,
  type Move,
  newGame,
  playMove,
  recycleMove,
  type Session,
  type StuckGate,
  spiderOptions,
  startSession,
  stuckGate,
  type VariantId,
} from "@web-games/solitaire-core";
import { render } from "preact";
import { act } from "preact/test-utils";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { redealsLeft } from "../src/a11y/labels";
import { toSavedGame } from "../src/game/engine";
import {
  DEAL_TEXT,
  DRAW_TEXT,
  HOPELESS_TEXT,
  keepsDismissal,
  RECYCLE_TEXT,
  stuckHelp,
  UNCLEAR_TEXT,
} from "../src/game/stuck";
import { Table } from "../src/table/Table";
import { byText, click, flush, type Mounted, mount, pointer, seedSave } from "./helpers";

let current: Mounted | null = null;
const restore: Array<() => void> = [];

beforeEach(() => {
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

/**
 * Klondike deal 57 has no move at all except the stock, so the prompt shows at the end of each
 * pass: after 24 draws (draw 1) or 8 draws (draw 3). Spider deal 230 has nothing but deals.
 */
const KLONDIKE_SEED = 57;
const PASS_DRAWS = 24;
const SPIDER_SEED = 230;

const resume = async (
  variant: VariantId,
  seed: number,
  draws: number,
  settings = {},
  drawCount: 1 | 3 = 1,
) => {
  const options =
    variant === "spider"
      ? spiderOptions(1)
      : variant === "klondike"
        ? klondikeOptions(drawCount)
        : freecellOptions();
  let session: Session = startSession({ options, seed });
  for (let i = 0; i < draws; i++) session = playMove(session, drawMove()) as Session;
  return resumeSession(variant, session, settings);
};

const resumeSession = async (variant: VariantId, session: Session, settings = {}, wait = true) => {
  const adapter = createMemoryAdapter();
  await seedSave(adapter, {
    onboardingDone: true,
    settings: { autoMove: false, autoComplete: false, reducedMotion: true, ...settings },
    games: {
      klondike: null,
      spider: null,
      freecell: null,
      [variant]: toSavedGame(session, 30, null),
    },
  });
  current = await mount({ adapter });
  await click(byText(current.host, "button", "Continue"));
  if (wait) await settle();
  return current;
};

/** The solver check runs off the main thread, in timer ticks here: let it finish. */
const settle = async (): Promise<void> => {
  for (let i = 0; i < 8; i++) await flush();
};

const banner = (host: ParentNode): HTMLElement | null =>
  host.querySelector("[data-testid=stuck-banner]");
const moves = (host: ParentNode): string =>
  host.querySelector("[data-testid=moves]")?.textContent ?? "";
const tapStock = async (host: ParentNode, times = 1): Promise<void> => {
  for (let i = 0; i < times; i++) {
    await act(() => {
      const stock = host.querySelector("[data-slot=stock]") as Element;
      pointer(stock, "pointerdown", 40, 40);
      pointer(stock, "pointerup", 40, 40);
    });
  }
  await settle();
};
const badge = (host: ParentNode): HTMLElement | null =>
  host.querySelector("[data-testid=stock-badge]");

describe("the no obvious moves prompt", () => {
  it("offers to turn the waste over after a full pass, pulses the stock and announces itself", async () => {
    const app = await resume("klondike", KLONDIKE_SEED, PASS_DRAWS);
    const shown = banner(app.host);
    expect(shown).not.toBeNull();
    expect(shown?.textContent).toContain(
      "No obvious moves on the table. Turn the waste back over.",
    );
    expect(byText(shown as HTMLElement, "button", "Turn over")).not.toBeNull();
    expect(byText(shown as HTMLElement, "button", "Draw")).toBeNull();
    expect(byText(shown as HTMLElement, "button", "Undo")).not.toBeNull();
    expect(byText(shown as HTMLElement, "button", "New deal")).not.toBeNull();
    expect(app.host.querySelector("[data-testid=stock-nudge]")).not.toBeNull();
    expect(app.env.announcer.last.trim()).toBe(RECYCLE_TEXT);
  });

  it("stays away part way through the pass, however stuck the table is", async () => {
    for (const draws of [1, 2, 12, PASS_DRAWS - 1]) {
      const app = await resume("klondike", KLONDIKE_SEED, draws);
      expect(banner(app.host), `after ${draws} draws`).toBeNull();
      expect(app.host.querySelector("[data-testid=stock-nudge]")).toBeNull();
      current?.unmount();
      current = null;
      document.body.replaceChildren();
    }
  });

  it("does the same with three cards at a time: only the end of the pass", async () => {
    const early = await resume("klondike", KLONDIKE_SEED, 4, {}, 3);
    expect(banner(early.host)).toBeNull();
    early.unmount();
    current = null;
    document.body.replaceChildren();
    const done = await resume("klondike", KLONDIKE_SEED, 8, {}, 3);
    expect(banner(done.host)?.textContent).toContain(RECYCLE_TEXT);
  });

  it("offers to deal in spider with the spider wording", async () => {
    const app = await resume("spider", SPIDER_SEED, 1);
    const shown = banner(app.host) as HTMLElement;
    expect(shown.textContent).toContain("No obvious moves. Deal a new row from the stock.");
    expect(byText(shown, "button", "Deal")).not.toBeNull();
    expect(moves(app.host)).toContain("1");
    await click(byText(shown, "button", "Deal"));
    expect(moves(app.host)).toContain("2");
  });

  it("turns the waste over from the banner and goes away at once", async () => {
    const app = await resume("klondike", KLONDIKE_SEED, PASS_DRAWS);
    expect(banner(app.host)).not.toBeNull();
    await click(byText(banner(app.host) as HTMLElement, "button", "Turn over"));
    expect(moves(app.host)).toContain("25");
    expect(banner(app.host)).toBeNull();
    expect(app.host.querySelector("[data-testid=stock-nudge]")).toBeNull();
  });

  it("undoes from the banner", async () => {
    const app = await resume("klondike", KLONDIKE_SEED, PASS_DRAWS);
    await click(byText(banner(app.host) as HTMLElement, "button", "Undo"));
    expect(moves(app.host)).toContain("23");
    expect(banner(app.host)).toBeNull();
  });

  it("asks before starting a new deal from the banner", async () => {
    const app = await resume("klondike", KLONDIKE_SEED, PASS_DRAWS);
    await click(byText(banner(app.host) as HTMLElement, "button", "New deal"));
    expect(byText(document.body, "h2, h3, [role=dialog]", "Start a new deal?")).not.toBeNull();
  });

  it("can be dismissed, and then stays away through more draws and a whole new pass", async () => {
    const app = await resume("klondike", KLONDIKE_SEED, PASS_DRAWS);
    await click(app.host.querySelector("[data-testid=stuck-dismiss]"));
    expect(banner(app.host)).toBeNull();
    await click(app.host.querySelector("[data-testid=control-menu]"));
    await click(byText(document.body, "button", "Resume"));
    await flush();
    expect(banner(app.host)).toBeNull();
    // Turn over and draw all the way through again: the stock is empty once more, the same
    // position the prompt would have come back on before.
    await tapStock(app.host, 1 + PASS_DRAWS);
    expect(moves(app.host)).toContain("49");
    expect(banner(app.host)).toBeNull();
    expect(app.host.querySelector("[data-testid=stock-nudge]")).toBeNull();
  });

  it("is only held back by being closed: the same position fresh shows it again", async () => {
    let session: Session = startSession({ options: klondikeOptions(1), seed: KLONDIKE_SEED });
    for (let i = 0; i < PASS_DRAWS; i++) session = playMove(session, drawMove()) as Session;
    session = playMove(session, recycleMove()) as Session;
    for (let i = 0; i < PASS_DRAWS; i++) session = playMove(session, drawMove()) as Session;
    const app = await resumeSession("klondike", session);
    expect(moves(app.host)).toContain("49");
    expect(banner(app.host)?.textContent).toContain(RECYCLE_TEXT);
  });

  it("comes back after undo and redo, which are not stock moves", async () => {
    const app = await resume("klondike", KLONDIKE_SEED, PASS_DRAWS);
    await click(app.host.querySelector("[data-testid=stuck-dismiss]"));
    expect(banner(app.host)).toBeNull();
    await click(app.host.querySelector("[data-testid=control-undo]"));
    await click(app.host.querySelector("[data-testid=control-redo]"));
    await settle();
    expect(moves(app.host)).toContain("24");
    expect(banner(app.host)).not.toBeNull();
  });

  it("holds the dismissal through stock moves only", () => {
    const table: Move = { kind: "tt", from: 0, to: 1, count: 1 };
    expect(keepsDismissal(drawMove())).toBe(true);
    expect(keepsDismissal(recycleMove())).toBe(true);
    for (const kind of ["tt", "wt", "wf", "tf", "ft", "tc", "ct", "cf"] as const) {
      expect(keepsDismissal({ ...table, kind }), kind).toBe(false);
    }
  });

  it("does not interrupt an untouched deal", async () => {
    const app = await resume("klondike", KLONDIKE_SEED, 0);
    expect(banner(app.host)).toBeNull();
  });
});

/** Klondike with no redeals, seed 773: the last of these moves is a draw, after which nothing is legal. */
const DEAD_MOVES =
  "AAAFYBFQBAAAAAAAAAEABAAAAAAAAAAAADARAAADARGERAAAGARFEBFEBGERAAAFEBGERFEBGERGARFEBAAAFEBGERFEBAAAEABAAADBRDAhGERCUiFEBCJhCYhAAADBRGERFEBCJhAAACYhCJhCYhCJhGERFEBCYhGERFEBCJhAAADAhGERFEBGERAAAFEBGERFEBGERAAAAAAFEBGERFEBAAA";

const deadSession = (): { before: Session; after: Session } => {
  const decoded = decodeMoves(DEAD_MOVES);
  if (!decoded.ok) throw new Error("bad moves");
  let session: Session = startSession({ options: klondikeOptions(1, 0), seed: 773 });
  let before = session;
  for (const m of decoded.moves) {
    before = session;
    session = playMove(session, m) as Session;
  }
  return { before, after: session };
};

/** FreeCell deal 4 after four moves into the cells: every cell is full and nothing can move. */
const freecellDeadEnd = (): Session => {
  const decoded = decodeMoves("HYBHARHAhHAx");
  if (!decoded.ok) throw new Error("bad moves");
  let session: Session = startSession({ options: freecellOptions(), seed: 4 });
  for (const m of decoded.moves) session = playMove(session, m) as Session;
  return session;
};

const passEndSession = (): Session => {
  let session: Session = startSession({ options: klondikeOptions(1), seed: KLONDIKE_SEED });
  for (let i = 0; i < PASS_DRAWS; i++) session = playMove(session, drawMove()) as Session;
  return session;
};

describe("when the check settles", () => {
  it("shows nothing until the solver answers, then the prompt", async () => {
    const app = await resumeSession("klondike", passEndSession(), {}, false);
    expect(banner(app.host)).toBeNull();
    expect(app.host.querySelector("[data-testid=stock-nudge]")).toBeNull();
    await settle();
    expect(banner(app.host)).not.toBeNull();
  });

  it("with no move at all shows one message: the prompt, not the old line as well", async () => {
    const { before, after } = deadSession();
    expect(isStuck(before.state)).toBe(false);
    expect(isStuck(after.state)).toBe(true);
    const app = await resumeSession("klondike", before);
    expect(banner(app.host)).toBeNull();
    // The last draw leaves no move, so the game itself notices it is stuck (the old message).
    await act(() => {
      const stock = app.host.querySelector("[data-slot=stock]") as Element;
      pointer(stock, "pointerdown", 40, 40);
      pointer(stock, "pointerup", 40, 40);
    });
    await settle();
    const shown = banner(app.host) as HTMLElement;
    expect(shown.textContent).toContain(HOPELESS_TEXT);
    expect(byText(shown, "button", "Draw")).toBeNull();
    expect(byText(shown, "button", "Undo")).not.toBeNull();
    const lines = [...app.host.querySelectorAll(".hint-text")].map((el) => el.textContent ?? "");
    expect(lines.join("|")).not.toContain("No moves are left");
    expect(app.host.querySelector("[data-testid=stock-nudge]")).toBeNull();
    // Closing the prompt hands the line back, so a stuck player is never left without a message.
    await click(app.host.querySelector("[data-testid=stuck-dismiss]"));
    expect(banner(app.host)).toBeNull();
    const after2 = [...app.host.querySelectorAll(".hint-text")].map((el) => el.textContent ?? "");
    expect(after2.join("|")).toContain("No moves are left");
  });

  it("pressing Hint on a dead position says it once: the prompt, not the old line as well", async () => {
    const session = freecellDeadEnd();
    expect(legalMoves(session.state, true)).toHaveLength(0);
    const app = await resumeSession("freecell", session);
    expect(banner(app.host)?.textContent).toContain(HOPELESS_TEXT);
    const say = vi.spyOn(app.env.announcer, "say");
    await click(app.host.querySelector("[data-testid=control-hint]"));
    await settle();
    expect(say.mock.calls.filter(([text]) => String(text).includes("No moves are left"))).toEqual(
      [],
    );
    const lines = [...app.host.querySelectorAll(".hint-text")].map((el) => el.textContent ?? "");
    expect(lines.join("|")).not.toContain("No moves are left");
    expect(banner(app.host)?.textContent).toContain(HOPELESS_TEXT);
    // With the prompt closed the old line is the one message left, so Hint still answers.
    await click(app.host.querySelector("[data-testid=stuck-dismiss]"));
    await click(app.host.querySelector("[data-testid=control-hint]"));
    const closed = [...app.host.querySelectorAll(".hint-text")].map((el) => el.textContent ?? "");
    expect(closed.join("|")).toContain("No moves are left");
  });

  it("is announced once per appearance, not on every draw in between", async () => {
    const app = await resume("klondike", KLONDIKE_SEED, PASS_DRAWS);
    const say = vi.spyOn(app.env.announcer, "say");
    await click(byText(banner(app.host) as HTMLElement, "button", "Turn over"));
    expect(banner(app.host)).toBeNull();
    await tapStock(app.host, PASS_DRAWS);
    expect(banner(app.host)).not.toBeNull();
    const said = say.mock.calls.filter(([text]) => text === RECYCLE_TEXT);
    expect(said).toHaveLength(1);
    expect(say.mock.calls.filter(([text]) => text === DRAW_TEXT)).toHaveLength(0);
  });

  it("keeps the prompt up while the next position is checked, so it does not flicker", async () => {
    // Spider, four suits, deal 220: the first and the second row both leave nothing to play.
    let session: Session = startSession({ options: spiderOptions(4), seed: 220 });
    session = playMove(session, drawMove()) as Session;
    const app = await resumeSession("spider", session);
    const first = banner(app.host);
    expect(first?.textContent).toContain(DEAL_TEXT);
    await click(byText(first as HTMLElement, "button", "Deal"));
    expect(moves(app.host)).toContain("2");
    // The solver has not answered for the new position yet, and the prompt has not gone.
    expect(banner(app.host)).not.toBeNull();
    expect(byText(banner(app.host) as HTMLElement, "button", "Deal")).not.toBeNull();
    await settle();
    expect(banner(app.host)).not.toBeNull();
    // The third row gives a move that makes progress: this is when the prompt goes.
    await click(byText(banner(app.host) as HTMLElement, "button", "Deal"));
    expect(banner(app.host)).toBeNull();
  });

  it("drops the prompt as soon as the check says none is needed", async () => {
    const app = await resume("klondike", KLONDIKE_SEED, PASS_DRAWS);
    await click(app.host.querySelector("[data-testid=control-undo]"));
    expect(banner(app.host)).toBeNull();
  });
});

const cssFile = (name: string): string =>
  readFileSync(join(__dirname, `../src/styles/${name}`), "utf8");
const ruleFor = (css: string, selector: string): string => {
  const at = css.indexOf(`${selector} {`);
  if (at < 0) throw new Error(`no rule for ${selector}`);
  return css.slice(at, css.indexOf("}", at));
};

describe("where the prompt sits", () => {
  it("is outside the table, so it cannot cover a card", async () => {
    const app = await resume("klondike", KLONDIKE_SEED, PASS_DRAWS);
    const shown = [...app.host.querySelectorAll("[data-testid=stuck-banner]")];
    expect(shown.length).toBeGreaterThan(0);
    const table = app.host.querySelector("[data-testid=table-wrap]") as HTMLElement;
    for (const el of shown) {
      expect(table.contains(el)).toBe(false);
      expect(el.closest(".stuck-slot")).not.toBeNull();
      expect(el.closest(".bottom-bar, .side-panel")).not.toBeNull();
    }
  });

  /** What lays out the page: the element tree around the table, controls and message line. */
  const shape = (host: ParentNode): string => {
    const describeNode = (el: Element): string =>
      el.matches(".table-wrap")
        ? "table-wrap"
        : `${el.tagName}.${el.className}[${[...el.children]
            .filter((c) => !c.matches("[data-testid=stuck-banner]"))
            .map(describeNode)
            .join(",")}]`;
    return ["game-main", "bottom-bar"]
      .map((name) => describeNode(host.querySelector(`.${name}`) as Element))
      .join("|");
  };

  it("adds nothing to the page layout when it shows: the bar and the main area keep their shape", async () => {
    // One draw from the end of the pass: no prompt. The next draw brings it up.
    let session: Session = startSession({ options: klondikeOptions(1), seed: KLONDIKE_SEED });
    for (let i = 0; i < PASS_DRAWS - 1; i++) session = playMove(session, drawMove()) as Session;
    const app = await resumeSession("klondike", session);
    expect(banner(app.host)).toBeNull();
    const without = shape(app.host);
    await tapStock(app.host);
    expect(banner(app.host)).not.toBeNull();
    expect(shape(app.host)).toBe(without);
    // The banner is the only thing that came, and it came inside a slot that was already there.
    for (const el of app.host.querySelectorAll("[data-testid=stuck-banner]")) {
      expect(el.parentElement?.classList.contains("stuck-slot")).toBe(true);
    }
  });

  it("is laid over its slot (a phone's message line, the side panel's foot), not placed in the flow", () => {
    const css = cssFile("game.css");
    expect(ruleFor(css, ".stuck-slot--bar .stuck-banner")).toMatch(/position:\s*absolute/);
    expect(ruleFor(css, ".stuck-slot--bar .stuck-banner")).toMatch(/inset:\s*0/);
    expect(ruleFor(css, ".stuck-slot--panel")).toMatch(/position:\s*absolute/);
    // The base rule, used wherever no slot overrides it, is the only one that flows, and it
    // is never rendered outside a slot (checked above).
    expect(ruleFor(css, ".stuck-slot")).toMatch(/position:\s*relative/);
  });

  it("reserves room on a phone that already holds the message line, so the table never resizes", () => {
    const css = cssFile("game.css");
    const slot = ruleFor(css, ".stuck-slot--bar");
    const px = Number(/min-height:\s*(\d+)px/.exec(slot)?.[1]);
    // Tall enough for two lines of text and a 44px target, so the banner fits without growing it.
    expect(px).toBeGreaterThanOrEqual(48);
    // The phone banner drops its secondary buttons rather than growing; Undo and Menu are below it.
    expect(ruleFor(css, ".stuck-slot--bar .stuck-secondary")).toMatch(/display:\s*none/);
    // Wide screens: the panel is positioned for the overlay, and the bar is gone.
    const wide = css.slice(css.indexOf("@media (min-width: 1024px)"));
    expect(wide).toMatch(/\.side-panel \{[^}]*position:\s*relative/);
  });

  it("has no motion of its own, so reduced motion has nothing to turn off", () => {
    const css = cssFile("game.css");
    expect(ruleFor(css, ".stuck-banner")).not.toMatch(/animation|transition/);
    expect(cssFile("motion.css")).not.toMatch(/\.stuck-(banner|slot)/);
  });

  it("is inside the screen's safe-area padding, which the whole game screen already has", () => {
    const css = cssFile("game.css");
    expect(ruleFor(css, ".app .game.wg-screen")).toContain("env(safe-area-inset-bottom");
  });
});

describe("what the prompt says per variant", () => {
  const klondike = newGame({ options: klondikeOptions(1), seed: KLONDIKE_SEED });
  const drawn = (
    playMove(
      startSession({ options: klondikeOptions(1), seed: KLONDIKE_SEED }),
      drawMove(),
    ) as Session
  ).state;

  it("offers the stock in klondike and spider, with each variant's words", () => {
    const gate = stuckGate(drawn, klondike);
    expect(gate?.stock?.kind).toBe("draw");
    const help = stuckHelp(drawn, gate as StuckGate, "stock");
    expect(help.text).toBe(DRAW_TEXT);
    expect(help.actionLabel).toBe("Draw");
    expect(help.action?.kind).toBe("draw");

    const spider = newGame({ options: spiderOptions(1), seed: SPIDER_SEED });
    const spiderGate = stuckGate(spider, null) ?? { stock: drawMove(), dead: false };
    const deal = stuckHelp(spider, spiderGate, "stock");
    expect(deal.text).toBe(DEAL_TEXT);
    expect(deal.actionLabel).toBe("Deal");
  });

  it("keeps the waste-recycle wording for klondike, and labels the button for what it does", () => {
    const gate = { stock: recycleMove(), dead: false };
    const help = stuckHelp(klondike, gate, "stock");
    expect(help.text).toBe(RECYCLE_TEXT);
    expect(help.action?.kind).toBe("recycle");
    expect(help.actionLabel).toBe("Turn over");
  });

  it("says nothing wins when the search ran dry, and offers no stock move", () => {
    const help = stuckHelp(klondike, { stock: null, dead: false }, "hopeless");
    expect(help.text).toBe(HOPELESS_TEXT);
    expect(help.action).toBeNull();
  });

  it("says nothing is obvious when the solver ran out of budget with no stock move", () => {
    const help = stuckHelp(klondike, { stock: null, dead: false }, "unclear");
    expect(help.text).toBe(UNCLEAR_TEXT);
    expect(help.action).toBeNull();
    // A stock kind without a stock move can never offer a button that does nothing.
    expect(stuckHelp(klondike, { stock: null, dead: false }, "stock").action).toBeNull();
  });

  it("has no gate while a move makes progress", () => {
    expect(stuckGate(newGame({ options: freecellOptions(), seed: 1 }), null)).toBeNull();
  });
});

describe("the stock badge", () => {
  it("counts the deals left in spider", async () => {
    const app = await resume("spider", SPIDER_SEED, 1);
    const el = badge(app.host);
    expect(el?.getAttribute("aria-label")).toBe("4 deals left");
    expect(el?.textContent).toBe("4");
  });

  it("counts the cards left in the klondike stock", async () => {
    const app = await resume("klondike", KLONDIKE_SEED, 1);
    expect(badge(app.host)?.getAttribute("aria-label")).toBe("23 cards in the stock");
    expect(badge(app.host)?.textContent).toBe("23");
  });

  it("shows redeals left when they are limited, and nothing for freecell", async () => {
    const host = document.createElement("div");
    document.body.append(host);
    const state = newGame({ options: klondikeOptions(1, 2), seed: 5 });
    const props = {
      size: { width: 390, height: 640 },
      settings: { leftHanded: false, largeIndex: false, cardBack: "brass-lattice" },
      hint: null,
      locked: false,
      onMove: () => undefined,
      onTap: () => undefined,
      onReject: () => undefined,
      onPick: () => undefined,
      onCursor: () => undefined,
    };
    await act(() => {
      render(<Table state={state} {...props} />, host);
    });
    expect(redealsLeft(state)).toBe(2);
    const el = host.querySelector("[data-testid=stock-badge]");
    expect(el?.getAttribute("aria-label")).toBe("24 cards in the stock, 2 redeals left");
    expect(el?.textContent).toContain("24");
    expect(el?.textContent).toContain("2");
    await act(() => {
      render(<Table state={newGame({ options: freecellOptions(), seed: 1 })} {...props} />, host);
    });
    expect(host.querySelector("[data-testid=stock-badge]")).toBeNull();
    render(null, host);
  });

  it("shows the same recycle arrow for an empty stock with unlimited redeals", async () => {
    const host = document.createElement("div");
    document.body.append(host);
    const props = {
      size: { width: 390, height: 640 },
      settings: { leftHanded: false, largeIndex: false, cardBack: "brass-lattice" },
      hint: null,
      locked: false,
      onMove: () => undefined,
      onTap: () => undefined,
      onReject: () => undefined,
      onPick: () => undefined,
      onCursor: () => undefined,
    };
    const deal = newGame({ options: klondikeOptions(1), seed: 5 });
    const emptied = { ...deal, stock: [], waste: deal.stock.slice(0, 5) };
    await act(() => {
      render(<Table state={emptied} {...props} />, host);
    });
    const unlimited = host.querySelector("[data-testid=stock-badge]");
    expect(unlimited?.getAttribute("aria-label")).toBe("Stock empty, tap to turn the waste over");
    expect(unlimited?.textContent).toBe("\u21bb");
    // Limited redeals show the same arrow with the count, so the two read alike.
    const limited = { ...emptied, options: klondikeOptions(1, 2) };
    await act(() => {
      render(<Table state={limited} {...props} />, host);
    });
    expect(host.querySelector("[data-testid=stock-badge]")?.textContent).toBe("\u21bb2");
    // Nothing left to turn over: no badge.
    await act(() => {
      render(<Table state={{ ...emptied, waste: [] }} {...props} />, host);
    });
    expect(host.querySelector("[data-testid=stock-badge]")).toBeNull();
    render(null, host);
  });

  it("never takes pointer input and does not pulse under reduced motion", () => {
    const table = readFileSync(join(__dirname, "../src/styles/table.css"), "utf8");
    expect(table).toMatch(/\.stock-badge-wrap,\s*\.stock-ring\s*{[^}]*pointer-events: none/);
    const motion = readFileSync(join(__dirname, "../src/styles/motion.css"), "utf8");
    expect(motion).toContain('.app[data-motion="reduced"] .stock-ring');
    expect(motion).toMatch(/prefers-reduced-motion[\s\S]*\.stock-ring/);
  });
});
