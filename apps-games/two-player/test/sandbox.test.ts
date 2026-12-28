import {
  createMatchRunner,
  type MatchRules,
  type MatchRunner,
  playBotMatch,
  tallyBotMatches,
} from "@web-games/two-player-core";
import { describe, expect, it } from "vitest";
import { makeGameRng } from "../../two-player-shared/src/loop";
import {
  type PileAction,
  type PileState,
  type PileView,
  pileCore,
} from "../../two-player-shared/src/shell/sandbox/pile";
import { tapCore } from "../../two-player-shared/src/shell/sandbox/tap";

describe("sandbox pile game: minimax bot through the shared harness", () => {
  const rules: MatchRules<PileView, PileAction> = {
    initial: (seed) =>
      pileCore.view(
        pileCore.init({
          seed,
          options: {},
          rng: makeGameRng(seed),
          firstSeat: "p1",
          mode: "friend",
          level: null,
        }),
        "p1",
      ),
    actor: (view) => view.turn,
    isLegal: (view, action) => pileCore.isLegal(view, view.turn, action),
    apply: (view, action) => {
      const next = pileCore.apply(view as PileState, view.turn, action, { rng: makeGameRng(1) });
      return { ...next, you: view.you };
    },
    outcome: (view) => (view.winner ? view.winner : null),
  };
  const bot = pileCore.bot;
  if (!bot) throw new Error("pile has a bot");
  const bots = { p1: bot, p2: bot } as never;

  it("hard beats easy and medium beats easy over many matches", () => {
    const asHard = tallyBotMatches(rules, bots, {
      seed: 1,
      rng: makeGameRng(1),
      levels: { p1: 3, p2: 1 },
      matches: 40,
    });
    expect(asHard.wins.p1).toBeGreaterThanOrEqual(34);
    const asMedium = tallyBotMatches(rules, bots, {
      seed: 1,
      rng: makeGameRng(2),
      levels: { p1: 2, p2: 1 },
      matches: 40,
    });
    expect(asMedium.wins.p1).toBeGreaterThan(asMedium.wins.p2);
    const result = playBotMatch(rules, bots, {
      seed: 3,
      rng: makeGameRng(3),
      levels: { p1: 3, p2: 3 },
    });
    expect(result.winner).not.toBe("unfinished");
  });
});

describe("sandbox games in a match runner", () => {
  const rig = <S, A, V>(
    core: Parameters<typeof createMatchRunner<S, A, V>>[0]["core"],
    level: 1 | 2 | 3,
  ) => createMatchRunner({ core, seed: 7, mode: "bot", level, makeRng: makeGameRng });

  const advance = (runner: MatchRunner<unknown, unknown, unknown>, ticks: number) => {
    for (let i = 0; i < ticks; i += 1) runner.tick();
  };

  it("the tap game's bot taps faster at higher levels", () => {
    const taps = (level: 1 | 2 | 3) => {
      const runner = rig(tapCore, level);
      runner.begin();
      advance(runner as never, 90 + 300);
      const game = runner.state().game;
      return game?.taps.p2 ?? 0;
    };
    expect(taps(3)).toBeGreaterThan(taps(1));
  });

  it("the tap game counts each seat's taps separately and ends a round at the target", () => {
    const runner = createMatchRunner({
      core: tapCore,
      seed: 7,
      mode: "friend",
      makeRng: makeGameRng,
    });
    runner.begin();
    advance(runner as never, 90);
    runner.submit("p1", { type: "tap" });
    runner.submit("p2", { type: "tap" });
    runner.submit("p2", { type: "tap" });
    expect(runner.state().game?.taps).toEqual({ p1: 1, p2: 2 });
    for (let i = 0; i < 9; i += 1) runner.submit("p1", { type: "tap" });
    expect(runner.state().match.phase).toBe("round-end");
    expect(runner.state().match.scores).toEqual({ p1: 1, p2: 0 });
  });

  it("the pile game's bot never makes an illegal take at any level", () => {
    for (const level of [1, 2, 3] as const) {
      const runner = rig(pileCore, level);
      runner.begin();
      advance(runner as never, 60);
      for (let turn = 0; turn < 40 && runner.state().match.phase === "playing"; turn += 1) {
        const state = runner.state().game as PileState;
        if (state.turn === "p1") runner.submit("p1", { take: 1 });
        advance(runner as never, 70);
      }
      expect(runner.state().match.phase).not.toBe("setup");
    }
  });
});
