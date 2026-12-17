import {
  campaignSeed,
  createBot,
  EV_ENEMY_DIED,
  EV_GATE,
  EV_TOWER_HIT,
  emptySave,
  encodeMoves,
  type Input,
  levelOf,
  levelOptions,
  loadoutOf,
  newGame,
  PLAYING,
  replay,
  resultOf,
  scoreOf,
  WON,
} from "@web-games/crowd-cannon-core";
import { describe, expect, it } from "vitest";
import { soundsOfEvents } from "../src/feedback/feedback";
import { COACH_HINTS, coachHint } from "../src/game/coach";
import { championReady, hudOf, nextHud } from "../src/game/hud";
import { prepareBattle } from "../src/game/launch";
import { BattleRunner, TICK_MS } from "../src/game/runner";

const options = levelOptions(1, loadoutOf(emptySave()));
const seed = campaignSeed(1);

const playLevel = (run: (runner: BattleRunner) => void) => {
  const battle = newGame(seed, options);
  const bot = createBot("sweep");
  const runner = new BattleRunner(battle, (b): Input => bot(b));
  run(runner);
  return { battle, runner };
};

describe("battle runner", () => {
  it("runs fixed ticks from wall time and keeps the leftover as the interpolation alpha", () => {
    const { runner, battle } = playLevel((r) => {
      expect(r.frame(TICK_MS * 2.5)).toBe(2);
    });
    expect(battle.tick).toBe(2);
    expect(runner.alpha).toBeCloseTo(0.5, 5);
  });

  it("never runs more than the catch-up limit after a long stall", () => {
    const { battle } = playLevel((r) => {
      r.frame(60_000);
    });
    expect(battle.tick).toBeLessThanOrEqual(6);
  });

  it("does not advance while paused", () => {
    const { battle } = playLevel((r) => {
      r.paused = true;
      r.frame(1000);
    });
    expect(battle.tick).toBe(0);
  });

  it("remembers the previous cannon place for interpolation", () => {
    const { runner, battle } = playLevel((r) => {
      r.advance(40);
    });
    expect(runner.prevCx).not.toBe(battle.cx);
  });

  it("the recorded moves replay to the very same score through the core", () => {
    const { battle, runner } = playLevel((r) => {
      r.advance(11_000);
    });
    expect(battle.status).toBe(WON);
    const moves = runner.moves();
    const result = replay(seed, moves, options);
    expect(result.valid).toBe(true);
    expect(result.finished).toBe(true);
    expect(result.score).toBe(scoreOf(battle));
    expect(encodeMoves(moves).length).toBeGreaterThan(0);
  });

  it("fires the end hook exactly once", () => {
    let ended = 0;
    const battle = newGame(seed, options);
    const bot = createBot("sweep");
    const runner = new BattleRunner(battle, (b) => bot(b), { onEnd: () => (ended += 1) });
    runner.advance(11_000);
    runner.advance(100);
    expect(ended).toBe(1);
    expect(runner.over).toBe(true);
  });
});

describe("launch", () => {
  it("builds the same battle for the same request", () => {
    const a = prepareBattle({ kind: "level", level: 3 }, emptySave(), "2026-12-16");
    const b = prepareBattle({ kind: "level", level: 3 }, emptySave(), "2026-12-16");
    expect(a.seed).toBe(b.seed);
    expect(a.levelId).toBe(3);
    expect(a.mode).toBe("level");
  });

  it("the daily seed follows the date and practice is flagged", () => {
    const one = prepareBattle({ kind: "daily", scored: true }, emptySave(), "2026-12-16");
    const two = prepareBattle({ kind: "daily", scored: true }, emptySave(), "2026-12-17");
    const practice = prepareBattle({ kind: "daily", scored: false }, emptySave(), "2026-12-16");
    expect(one.seed).not.toBe(two.seed);
    expect(one.mode).toBe("daily");
    expect(practice.mode).toBe("practice");
    expect(practice.seed).toBe(one.seed);
  });

  it("the stress level starts with an endless wave", () => {
    const stress = prepareBattle({ kind: "stress" }, emptySave(), "2026-12-16");
    expect(stress.mode).toBe("stress");
    expect(stress.battle.status).toBe(PLAYING);
  });
});

describe("hud and coach", () => {
  it("keeps the same hud object while nothing visible changes", () => {
    const battle = newGame(seed, options);
    const first = nextHud(null, battle);
    expect(nextHud(first, battle)).toBe(first);
    new BattleRunner(battle, () => ({ aimX: 512, fireChampion: false, swap: false })).advance(70);
    expect(nextHud(first, battle)).not.toBe(first);
    expect(hudOf(battle).tower).toBeLessThanOrEqual(1);
    expect(championReady(first)).toBe(false);
  });

  it("teaches aiming, then gates, then the charge ring, then stops", () => {
    const base = { tick: 10, moved: false, gateSeen: false, charge: 0 };
    expect(coachHint(base)).toBe(COACH_HINTS.aim);
    expect(coachHint({ ...base, moved: true })).toBe(COACH_HINTS.gate);
    expect(coachHint({ ...base, moved: true, gateSeen: true, charge: 0.6 })).toBe(
      COACH_HINTS.charge,
    );
    expect(coachHint({ ...base, tick: 4000, moved: true })).toBeNull();
  });
});

describe("feedback mapping", () => {
  it("turns battle events into one sound each", () => {
    const battle = newGame(seed, options);
    const events = [
      EV_ENEMY_DIED,
      0,
      0,
      0,
      EV_ENEMY_DIED,
      0,
      0,
      0,
      EV_GATE,
      0,
      0,
      0,
      EV_TOWER_HIT,
      0,
      0,
      0,
    ];
    expect(soundsOfEvents(events, battle).sort()).toEqual(["gate", "pop", "thud"]);
    expect(soundsOfEvents([], battle)).toEqual([]);
  });

  it("a result of a won run is what the sheet shows", () => {
    const { battle } = playLevel((r) => {
      r.advance(11_000);
    });
    const result = resultOf(battle, 0);
    expect(result.won).toBe(true);
    expect(result.stars).toBeGreaterThanOrEqual(1);
    expect(levelOf(1).id).toBe(1);
  });
});
