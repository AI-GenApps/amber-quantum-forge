import { timeControl } from "@web-games/chess-core";
import { afterEach, describe, expect, it } from "vitest";
import { type Crowns, NO_CROWNS, PLATINUM_CROWN } from "../src/game/crowns";
import { crownLabel, crownReason, goldSlots } from "../src/game/crowns-ui";
import { ResultSheet } from "../src/game/ResultSheet";
import type { FinishedView } from "../src/game/view-types";
import { defaultSave } from "../src/save/defaults";
import type { ChessSave } from "../src/save/types";
import { upgradeCrowns } from "../src/state/actions";
import { tapMove } from "./helpers/board";
import { pausedClock, resumeButton } from "./helpers/clock";
import {
  click,
  createTestEnv,
  flush,
  type Mounted,
  mountApp,
  mountWithEnv,
  removeAnimate,
} from "./helpers/env";
import { gameFrom, resumeRoute, withGame } from "./helpers/games";
import { clickSheetButton, clickTool, saveOf } from "./helpers/play";

let mounted: Mounted | null = null;

afterEach(() => {
  mounted?.unmount();
  mounted = null;
  removeAnimate();
  document.head.querySelector("#ch-crown-styles")?.remove();
  document.body.replaceChildren();
});

const gold = (count: 0 | 1 | 2 | 3): Crowns => ({ tier: "gold", gold: count });
const MATE_IN_ONE = "6k1/5ppp/8/8/8/8/8/R5K1 w - - 0 1";
const TIMED = timeControl(10, 0);
const TOP = { pip: PLATINUM_CROWN, odette: gold(1) };

const win = (overrides: Partial<FinishedView> = {}): FinishedView => ({
  token: "1-0",
  reason: "checkmate",
  rated: true,
  ratingDelta: 12,
  rating: 612,
  moves: 20,
  timeControl: null,
  crowns: gold(3),
  ...overrides,
});

const text = (selector: string): string =>
  document.querySelector(selector)?.textContent?.trim() ?? "";
const block = () => document.querySelector<HTMLElement>("[data-result-crowns]");
const count = (selector: string): number => document.querySelectorAll(selector).length;
const filled = (value: boolean): number =>
  count(`[data-crown="gold"][data-filled="${String(value)}"]`);

const noop = (): void => undefined;
const NOOP = { onRematch: noop, onNew: noop, onShare: noop, onHome: noop, onClose: noop };

const showSheet = async (finished: FinishedView, vsAi = true): Promise<void> => {
  const test = await createTestEnv({});
  mounted = await mountWithEnv(
    test.env,
    <ResultSheet open finished={finished} vsAi={vsAi} humanWhite opponent="pip" {...NOOP} />,
  );
  await flush(4);
};

describe("crown labels and reasons", () => {
  it("names each award and draws three slots from the left", () => {
    expect(crownLabel(PLATINUM_CROWN)).toBe("Platinum crown");
    expect(crownLabel(gold(2))).toBe("2 of 3 gold crowns");
    expect(crownLabel(NO_CROWNS)).toBe("No crowns earned");
    expect(goldSlots(gold(2))).toEqual([true, true, false]);
  });

  it("explains hints, undos, the untimed cap, Platinum and the evaluation bar", () => {
    const base = { crowns: gold(3), hintsUsed: 0, undosUsed: 0, assisted: false };
    const reason = (change: object) => crownReason({ ...base, ...change });
    expect(reason({})).toBe("Untimed: play with a clock for Platinum");
    expect(reason({ crowns: gold(2), hintsUsed: 1 })).toBe("1 hint used");
    expect(reason({ crowns: gold(1), hintsUsed: 2 })).toBe("2 hints used");
    expect(reason({ crowns: gold(2), undosUsed: 1 })).toBe("1 undo used");
    expect(reason({ crowns: gold(0), hintsUsed: 2, undosUsed: 3 })).toBe(
      "2 hints used, 3 undos used",
    );
    expect(reason({ crowns: PLATINUM_CROWN })).toBe("Timed win with no hints and no undos");
    expect(reason({ crowns: NO_CROWNS, assisted: true })).toBe("Played with the evaluation bar");
  });
});

describe("result sheet crowns", () => {
  it("shows three filled gold crowns, the label and the untimed reason", async () => {
    await showSheet(win());
    expect(block()?.getAttribute("data-result-crowns")).toBe("gold");
    expect([filled(true), filled(false)]).toEqual([3, 0]);
    expect(text("[data-crowns-label]")).toBe("3 of 3 gold crowns");
    expect(text("[data-crowns-reason]")).toBe("Untimed: play with a clock for Platinum");
    expect(document.querySelector("[data-new-best]")).toBeNull();
    expect(
      document.querySelector('[role="img"][data-tier="gold"]')?.getAttribute("aria-label"),
    ).toBe("Crowns: 3 of 3 gold crowns");
  });

  it("empties one crown per hint or undo and says why", async () => {
    await showSheet(win({ crowns: gold(2), hintsUsed: 1 }));
    expect([filled(true), filled(false)]).toEqual([2, 1]);
    expect(text("[data-crowns-reason]")).toBe("1 hint used");
  });

  it("shows one platinum crown, different in shape and label, for a clean timed win", async () => {
    await showSheet(win({ crowns: PLATINUM_CROWN, timeControl: TIMED }));
    expect(block()?.getAttribute("data-result-crowns")).toBe("platinum");
    expect([count('[data-crown="platinum"]'), count('[data-crown="gold"]')]).toEqual([1, 0]);
    expect(text("[data-crowns-label]")).toBe("Platinum crown");
    expect(text("[data-crowns-reason]")).toBe("Timed win with no hints and no undos");
  });

  it("explains an assisted win with no crowns", async () => {
    await showSheet(win({ crowns: NO_CROWNS, assisted: true, rated: false }));
    expect(count("[data-crown]")).toBe(0);
    expect(text("[data-crowns-label]")).toBe("No crowns earned");
    expect(text("[data-crowns-reason]")).toBe("Played with the evaluation bar");
    expect(document.querySelector("[data-result-casual]")).not.toBeNull();
  });

  it("shows nothing for a loss, a draw or Pass and Play", async () => {
    await showSheet(win({ token: "0-1", crowns: null }));
    expect(block()).toBeNull();
    mounted?.unmount();
    await showSheet(win({ token: "1/2-1/2", crowns: null }));
    expect(block()).toBeNull();
    mounted?.unmount();
    await showSheet(win(), false);
    expect(block()).toBeNull();
  });
});

describe("best crown per bot", () => {
  const withBest = (crowns: ChessSave["crowns"]): ChessSave => ({ ...defaultSave(), crowns });

  it("only upgrades the stored best", () => {
    const save = withBest({ pip: gold(2) });
    const same = { crowns: save.crowns, newBest: false };
    expect(upgradeCrowns(save, "pip", gold(1))).toEqual(same);
    expect(upgradeCrowns(save, "pip", gold(2))).toEqual(same);
    expect(upgradeCrowns(save, "pip", NO_CROWNS)).toEqual(same);
    expect(upgradeCrowns(save, null, PLATINUM_CROWN)).toEqual(same);
    const better = upgradeCrowns(save, "pip", gold(3));
    expect(better).toEqual({ crowns: { pip: gold(3) }, newBest: true });
    const top = upgradeCrowns(withBest(better.crowns), "pip", PLATINUM_CROWN);
    expect(top.crowns.pip).toEqual(PLATINUM_CROWN);
    expect(upgradeCrowns(withBest(top.crowns), "pip", gold(3)).newBest).toBe(false);
    expect(upgradeCrowns(withBest({}), "ravi", gold(0))).toEqual({
      crowns: { ravi: gold(0) },
      newBest: true,
    });
  });
});

const openGame = async (
  overrides: Parameters<typeof gameFrom>[1] = {},
  tweak: (base: ChessSave) => ChessSave = (base) => base,
) => {
  const game = gameFrom(MATE_IN_ONE, { mode: "ai", opponent: "pip", ...overrides });
  const test = await createTestEnv({
    save: (base) => tweak(withGame(game)(base)),
    route: resumeRoute(game),
  });
  mounted = await mountApp(test.env);
  await flush(6);
  const root = mounted.container;
  if (resumeButton(root) !== null) await click(resumeButton(root));
  const mate = async (): Promise<void> => {
    await tapMove(root, "a1", "a8");
    await flush(6);
  };
  return { test, root, mate };
};

describe("crowns through a real game", () => {
  it("awards three gold crowns for a clean untimed win and saves the best", async () => {
    const { test, mate } = await openGame();
    await mate();
    expect(block()?.getAttribute("data-result-gold")).toBe("3");
    expect(text("[data-crowns-reason]")).toBe("Untimed: play with a clock for Platinum");
    expect(text("[data-new-best]")).toBe("New best!");
    expect(saveOf(test).crowns).toEqual({ pip: gold(3) });
  });

  it.each([
    [{ hintsUsed: 1 }, 2],
    [{ takebacks: 1 }, 2],
    [{ takebacks: 2, hintsUsed: 3 }, 0],
  ] as const)("deducts a crown per hint and undo: %j", async (overrides, gets) => {
    const { test, mate } = await openGame(overrides);
    await mate();
    expect(block()?.getAttribute("data-result-gold")).toBe(String(gets));
    expect(saveOf(test).crowns.pip).toEqual(gold(gets));
  });

  it("counts a hint taken in this session", async () => {
    const { test, root, mate } = await openGame();
    await clickTool(root, "hint");
    await mate();
    expect(saveOf(test).crowns.pip).toEqual(gold(2));
  });

  it("awards Platinum for a clean timed win but gold with a hint", async () => {
    const clean = await openGame({ clock: pausedClock(TIMED, 0) });
    await clean.mate();
    expect(block()?.getAttribute("data-result-crowns")).toBe("platinum");
    expect(saveOf(clean.test).crowns.pip).toEqual(PLATINUM_CROWN);
    mounted?.unmount();
    const hinted = await openGame({ clock: pausedClock(TIMED, 0), hintsUsed: 1 });
    await hinted.mate();
    expect(block()?.getAttribute("data-result-crowns")).toBe("gold");
    expect(saveOf(hinted.test).crowns.pip).toEqual(gold(2));
  });

  it("never lowers a better stored crown and skips New best!", async () => {
    const { test, mate } = await openGame({ hintsUsed: 1 }, (base) => ({ ...base, crowns: TOP }));
    await mate();
    expect(document.querySelector("[data-new-best]")).toBeNull();
    expect(saveOf(test).crowns).toEqual(TOP);
  });

  it("gives no crowns for a loss", async () => {
    const { test, root } = await openGame();
    await clickTool(root, "resign");
    await clickSheetButton("Resign");
    expect(document.querySelector('[data-result-reason="resign"]')).not.toBeNull();
    expect(block()).toBeNull();
    expect(saveOf(test).crowns).toEqual({});
  });

  it("makes a game casual with no crown when the bar was on at the start", async () => {
    const { test, root, mate } = await openGame({}, (base) => ({
      ...base,
      settings: { ...base.settings, showEvalBar: true },
    }));
    expect(root.querySelector('[data-rated="false"]')).not.toBeNull();
    await mate();
    expect(block()?.getAttribute("data-result-crowns")).toBe("none");
    expect(text("[data-crowns-reason]")).toBe("Played with the evaluation bar");
    expect([saveOf(test).crowns, saveOf(test).rating.ratedGames]).toEqual([{}, 0]);
  });

  it("makes a game assisted when the bar goes on mid-game, and keeps it so", async () => {
    const { test, root, mate } = await openGame();
    expect(root.querySelector('[data-rated="true"]')).not.toBeNull();
    test.env.services.state.patchSettings({ showEvalBar: true });
    await flush(4);
    expect(saveOf(test).game?.assisted).toBe(true);
    expect(root.querySelector('[data-rated="false"]')).not.toBeNull();
    test.env.services.state.patchSettings({ showEvalBar: false });
    await flush(4);
    expect(saveOf(test).game?.assisted).toBe(true);
    await mate();
    expect(block()?.getAttribute("data-result-crowns")).toBe("none");
    expect(saveOf(test).crowns).toEqual({});
  });

  it("awards nothing in Pass and Play", async () => {
    const { test, mate } = await openGame({ mode: "pass", opponent: null });
    await mate();
    expect(document.querySelector('[data-result-reason="checkmate"]')).not.toBeNull();
    expect(block()).toBeNull();
    expect(saveOf(test).crowns).toEqual({});
  });
});

describe("bot picker", () => {
  const openPicker = async (crowns: ChessSave["crowns"]): Promise<HTMLElement> => {
    const test = await createTestEnv({
      save: (base) => ({ ...base, crowns }),
      route: { name: "setup", params: { mode: "ai" } },
    });
    mounted = await mountApp(test.env);
    await flush(4);
    return mounted.container;
  };

  it("shows the best crown on each bot that has one and nothing on the rest", async () => {
    const root = await openPicker({ pip: PLATINUM_CROWN, odette: gold(2), ravi: gold(0) });
    const badge = (id: string) => root.querySelector(`[data-persona-crown="${id}"]`);
    const label = (id: string) =>
      root.querySelector(`[data-persona="${id}"]`)?.getAttribute("aria-label");
    expect(badge("pip")?.querySelectorAll('[data-crown="platinum"]')).toHaveLength(1);
    const odette = (state: string) => badge("odette")?.querySelectorAll(`[data-filled="${state}"]`);
    expect([odette("true")?.length, odette("false")?.length]).toEqual([2, 1]);
    expect(badge("ravi")?.querySelectorAll('[data-filled="true"]')).toHaveLength(0);
    expect([badge("ingrid"), badge("cordelia")]).toEqual([null, null]);
    expect(label("pip")).toContain("Best crown against Pip Marlowe: Platinum crown");
    expect(label("ingrid")).not.toContain("Best crown");
  });
});
