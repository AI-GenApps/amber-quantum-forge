import type { ChaseView } from "@web-games/two-player-core/games/1-card-chase";
import { render } from "preact";
import { afterEach, describe, expect, it, vi } from "vitest";
import { type Harness, mountApp, settle } from "../../../test/helpers";
import type { GameEntry } from "../../catalog";
import { ChaseSeat } from "./ChaseSeat";
import { BOARD, ringCell, ringCells } from "./geometry";
import { game } from "./index";
import { AUTO_PLAY_MS } from "./useChaseTurn";

const entry: GameEntry = {
  id: 1,
  slug: "card-chase",
  name: "Card Chase",
  archetype: "CD",
  minTouchPoints: 1,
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

const q = (id: string, root: ParentNode = document): HTMLElement | null =>
  root.querySelector<HTMLElement>(`[data-testid='${id}']`);
const tap = (el: Element | null): void => {
  if (!el) throw new Error("nothing to tap");
  el.dispatchEvent(new MouseEvent("click", { bubbles: true }));
};
const sleep = (ms: number): Promise<void> => new Promise((resolve) => setTimeout(resolve, ms));

const play = async (
  mode: "friend" | "bot",
  level: 1 | 2 | 3 | null = null,
  options: { reduced?: boolean } = {},
) => {
  app = await mountApp({
    games: [entry],
    ...(options.reduced ? { systemReducedMotion: () => true } : {}),
  });
  // Seed 6 deals a 2 first: it launches a pawn and earns a second draw.
  app.services.router.push("play", { slug: "card-chase", mode, level, seed: 6 });
  for (let i = 0; i < 20 && !q("match"); i += 1) await settle();
  await settle();
  app.frames(190);
  await settle();
  return app;
};

describe("card chase view: whole match surface", () => {
  it("vs Friend: each seat draws its own upright board, the top copy turned by the shell", async () => {
    const harness = await play("friend");
    expect(q("match")?.dataset.phase).toBe("playing");
    expect(harness.host.querySelector("[data-seat='p2'] .duo-face--p2 .cc-board")).not.toBeNull();
    expect(harness.host.querySelector("[data-seat='p1'] .duo-face--p1 .cc-board")).not.toBeNull();
    expect(q("cc-status-p1")?.textContent).toContain("Tap the deck");
    expect(q("cc-status-p2")?.textContent).toContain("Their turn");
    expect(q("cc-deck-p1")?.dataset.active).toBe("true");
    expect(q("cc-deck-p2")?.dataset.active).toBe("false");
    // three pawns of each colour in a base, on both copies
    expect(harness.host.querySelectorAll("[data-testid^='cc-pawn-p1-']")).toHaveLength(6);
  });

  it("vs Friend: a draw shows the card on both copies and the single launch plays itself", async () => {
    await play("friend");
    tap(q("cc-deck-p2")); // not this seat's turn: nothing happens
    await settle();
    expect(q("cc-shown-p1")?.dataset.kind).toBe("none");
    tap(q("cc-deck-p1"));
    await settle();
    expect(q("cc-shown-p1")?.dataset.card).toBe("Forward 2");
    expect(q("cc-shown-p2")?.dataset.card).toBe("Forward 2");
    expect(q("cc-status-p1")?.textContent).toContain("launch");
    expect(app?.audioPlayed).toContain("tap");

    await sleep(AUTO_PLAY_MS + 150);
    await settle();
    // one pawn is on the ring, at its entry: progress 1 on both copies, and the 2 gives a second draw
    const on = (seat: string) =>
      [0, 1, 2].filter((i) => q(`cc-pawn-${seat}-mine-${i}`)?.dataset.progress === "1");
    expect(on("p1")).toHaveLength(1);
    expect(q("cc-pawn-p2-rival-0")?.dataset.progress).toBe("1");
    expect(q("cc-status-p1")?.textContent).toContain("Draw again");
    expect(q("cc-seat-p2")?.dataset.turn).toBe("p1");
  });

  it("vs Bot: the bot's seat takes no touches and answers a played turn through the core", async () => {
    await play("bot", 3);
    expect(q("zone-p2")?.dataset.disabled).toBe("true");
    expect(q("cc-status-p2")?.textContent).toContain("Bot");
    tap(q("cc-deck-p1"));
    await settle();
    await sleep(AUTO_PLAY_MS + 150);
    await settle();
    // the extra draw: draw again, then wait for the bot after the move
    await sleep(1300);
    tap(q("cc-deck-p1"));
    await settle();
    const before = q("cc-seat-p1")?.dataset.draws ?? "";
    expect(before.startsWith("2:")).toBe(true);
    await sleep(AUTO_PLAY_MS + 1300);
    await settle();
    app?.frames(240);
    await settle();
    const draws = (q("cc-seat-p1")?.dataset.draws ?? "0:0").split(":").map(Number);
    expect(draws[0]).toBeGreaterThanOrEqual(2);
    expect(draws[1]).toBeGreaterThanOrEqual(1);
    expect(q("cc-deck-p2")?.dataset.active).toBe("false");
  });

  it("stops the animations when reduced motion is on", async () => {
    await play("friend", null, { reduced: true });
    expect(q("cc-seat-p1")?.classList.contains("cc--still")).toBe(true);
    expect(q("cc-seat-p2")?.classList.contains("cc--still")).toBe(true);
  });
});

const view = (patch: Partial<ChaseView> = {}): ChaseView => ({
  you: "p1",
  turn: "p1",
  phase: "move",
  pawns: { p1: [5, 12, 0], p2: [0, 0, 0] },
  shown: { kind: "step", steps: 3 },
  shownBy: "p1",
  deckLeft: 30,
  discard: [],
  extra: false,
  draws: { p1: 3, p2: 2 },
  last: null,
  winner: null,
  ...patch,
});

const mount = (v: ChaseView, seat: "p1" | "p2" = "p1") => {
  const submit = vi.fn(() => true);
  const feel = { emit: vi.fn(), setLayout: vi.fn() };
  const host = document.createElement("div");
  document.body.append(host);
  render(
    <ChaseSeat
      seat={seat}
      view={v}
      phase="playing"
      mode="friend"
      isBot={false}
      scores={{ p1: 0, p2: 0 }}
      submit={submit}
      size={{ width: 390, height: 380 }}
      feel={feel as never}
      reducedMotion={false}
    />,
    host,
  );
  return { host, submit, feel };
};

describe("card chase view: choosing a move", () => {
  it("rings the pawns the card can play, previews the target and commits on a second tap", async () => {
    const { host, submit } = mount(view());
    expect(q("cc-pawn-p1-mine-0", host)?.dataset.movable).toBe("true");
    expect(q("cc-pawn-p1-mine-1", host)?.dataset.movable).toBe("true");
    expect(q("cc-pawn-p1-mine-2", host)?.dataset.movable).toBe("false");
    tap(q("cc-pawn-p1-mine-0", host)?.querySelector(".cc-tap") ?? null);
    await settle();
    expect(q("cc-ghost-p1", host)?.dataset.to).toBe("8");
    expect(q("cc-path-p1", host)).not.toBeNull();
    expect(submit).not.toHaveBeenCalled();
    tap(q("cc-ghostpawn-p1", host)?.querySelector(".cc-tap") ?? null);
    expect(submit).toHaveBeenCalledWith({ type: "move", pawn: 0 });
  });

  it("cancels the selection on a tap elsewhere and also commits on the pawn's second tap", async () => {
    const { host, submit } = mount(view());
    const pawn = () => q("cc-pawn-p1-mine-1", host)?.querySelector(".cc-tap") ?? null;
    tap(pawn());
    await settle();
    expect(q("cc-ghost-p1", host)?.dataset.to).toBe("15");
    tap(host.querySelector(".cc-field"));
    await settle();
    expect(q("cc-ghost-p1", host)).toBeNull();
    tap(pawn());
    await settle();
    tap(pawn());
    expect(submit).toHaveBeenCalledWith({ type: "move", pawn: 1 });
  });

  it("shows a burst on a move that bumps a rival pawn", async () => {
    // progress 8 is ring square 7; the rival's progress 28 stands on square 7 as well
    const { host } = mount(view({ pawns: { p1: [5, 12, 0], p2: [28, 0, 0] } }));
    tap(q("cc-pawn-p1-mine-0", host)?.querySelector(".cc-tap") ?? null);
    await settle();
    expect(host.querySelector(".cc-burst")).not.toBeNull();
  });

  it("swap: choose your pawn, then the rival pawn to take its square", async () => {
    const { host, submit } = mount(
      view({ shown: { kind: "swap" }, pawns: { p1: [5, 12, 0], p2: [3, 0, 7] } }),
    );
    expect(q("cc-pawn-p1-rival-0", host)?.dataset.target).toBe("false");
    tap(q("cc-pawn-p1-mine-0", host)?.querySelector(".cc-tap") ?? null);
    await settle();
    expect(q("cc-pawn-p1-rival-0", host)?.dataset.target).toBe("true");
    expect(q("cc-pawn-p1-rival-1", host)?.dataset.target).toBe("false");
    tap(q("cc-pawn-p1-rival-2", host)?.querySelector(".cc-tap") ?? null);
    expect(submit).toHaveBeenCalledWith({ type: "swap", pawn: 0, rival: 2 });
  });

  it("takes no taps on the waiting seat and plays a lone legal move by itself", async () => {
    const wait = mount(view({ turn: "p2" }));
    expect(wait.host.querySelectorAll(".cc-tap[role='button']")).toHaveLength(1); // only the deck
    expect(q("cc-seat-p1", wait.host)?.classList.contains("cc--wait")).toBe(true);
    document.body.replaceChildren();

    const lone = mount(view({ pawns: { p1: [5, 0, 0], p2: [0, 0, 0] } }));
    await sleep(AUTO_PLAY_MS + 150);
    expect(lone.submit).toHaveBeenCalledWith({ type: "move", pawn: 0 });
  });

  it("draws the second seat's own pieces at the bottom of its copy", () => {
    const { host } = mount(
      view({ you: "p2", turn: "p2", pawns: { p1: [0, 0, 0], p2: [1, 0, 0] } }),
      "p2",
    );
    // p2's progress 1 is its entry: bottom middle of its own copy, 5 cells in, 10 down
    expect(q("cc-pawn-p2-mine-0", host)?.getAttribute("style")).toContain("translate(55px, 105px)");
  });
});

describe("card chase geometry", () => {
  it("lays the 40 ring squares on the board edge once each, with square 20 opposite square 0", () => {
    const cells = ringCells().map((c) => `${c.col},${c.row}`);
    expect(new Set(cells).size).toBe(40);
    expect(ringCell(0)).toEqual({ col: 5, row: 10 });
    expect(ringCell(20)).toEqual({ col: 5, row: 0 });
    for (const c of ringCells()) {
      expect(c.col === 0 || c.col === 10 || c.row === 0 || c.row === 10).toBe(true);
      expect(c.col * 10).toBeLessThan(BOARD);
    }
  });
});
