import {
  type Battle,
  CHARGE_MAX,
  EV_GATE,
  EV_LEAK,
  encodeMoves,
  resultOf,
  WON,
} from "@web-games/crowd-cannon-core";
import { useCallback, useEffect, useRef, useState } from "preact/hooks";
import { useApp } from "../app/AppContext";
import type { BattleRequest } from "../app/routes";
import type { ArenaFrame, ArenaHandle } from "../arena/types";
import { resultLine } from "../copy/text";
import { PerfMeter } from "../dev/perf";
import { keepStressing } from "../dev/stress";
import { soundsOfEvents } from "../feedback/feedback";
import { reportFinished } from "../online";
import type { BattlePhase } from "../portal";
import { finishDaily, markOnboarded, winLevel } from "../save/actions";
import { type CoachState, coachHint } from "./coach";
import { type HudState, hudOf, nextHud } from "./hud";
import { HumanInput } from "./input";
import { type Launch, prepareBattle } from "./launch";
import { BattleRunner } from "./runner";

/** What a finished run was worth, for the result sheet. */
export interface Outcome {
  readonly won: boolean;
  readonly stars: number;
  readonly score: number;
  readonly seconds: number;
  readonly survivors: number;
  readonly integrity: number;
  readonly maxIntegrity: number;
  readonly coins: number;
  readonly gems: number;
  /** More stars than ever before on this level. */
  readonly improved: boolean;
}

export interface BattleSession {
  readonly launch: Launch;
  readonly hud: HudState;
  readonly coach: string | null;
  readonly outcome: Outcome | null;
  readonly paused: boolean;
  readonly perf: PerfMeter;
  readonly setHandle: (handle: ArenaHandle | null) => void;
  readonly input: () => HumanInput | null;
  readonly pause: () => void;
  readonly resume: () => void;
  readonly restart: () => void;
}

const HUD_INTERVAL_MS = 100;
const RESULT_DELAY_MS = 700;

type MutableFrame = { -readonly [K in keyof ArenaFrame]: ArenaFrame[K] };

/**
 * Runs one battle: builds it from the request, drives the fixed-step loop from the frame scheduler,
 * draws through the arena handle, feeds sound, haptics and announcements from the events and saves
 * the result when the run ends.
 */
export const useBattle = (request: BattleRequest): BattleSession => {
  const env = useApp();
  const { services } = env;
  const [launch, setLaunch] = useState<Launch>(() =>
    prepareBattle(request, services.profile.get().progress, services.today()),
  );
  const [hud, setHud] = useState<HudState>(() => hudOf(launch.battle));
  const [coach, setCoach] = useState<string | null>(null);
  const [outcome, setOutcome] = useState<Outcome | null>(null);
  const [paused, setPaused] = useState(false);
  const [handle, setHandle] = useState<ArenaHandle | null>(null);
  const runner = useRef<BattleRunner | null>(null);
  const human = useRef<HumanInput | null>(null);
  const perf = useRef(new PerfMeter()).current;
  const clock = useRef(0);

  const pause = useCallback((): void => {
    const current = runner.current;
    if (!current || current.over) return;
    current.paused = true;
    setPaused(true);
  }, []);

  const resume = useCallback((): void => {
    if (runner.current) runner.current.paused = false;
    clock.current = 0;
    setPaused(false);
  }, []);

  const restart = useCallback((): void => {
    setOutcome(null);
    setPaused(false);
    setLaunch(prepareBattle(request, services.profile.get().progress, services.today()));
  }, [request, services]);

  // A portal build tells its portal when play starts, pauses, ends or is abandoned (CrazyGames' gameplay
  // start and stop, Playgama's level messages). `launch` changes with every new run.
  const phase: BattlePhase | null = outcome
    ? outcome.won
      ? "won"
      : "lost"
    : handle
      ? paused
        ? "paused"
        : "playing"
      : null;
  const portalLevel = launch.mode === "level" ? launch.levelId : null;
  useEffect(() => {
    if (phase) env.portal?.battle(phase, { level: portalLevel, run: launch });
  }, [env, phase, portalLevel, launch]);
  const launchRef = useRef(launch);
  launchRef.current = launch;
  useEffect(() => () => env.portal?.battle("left", { level: null, run: launchRef.current }), [env]);

  // The scored daily try begins with the battle, so leaving early still uses it.
  // biome-ignore lint/correctness/useExhaustiveDependencies: runs once for the first launch only
  useEffect(() => {
    if (launch.mode === "daily") {
      services.update((p) => ({
        ...p,
        daily: { date: launch.date, status: "playing", won: false, score: 0, stars: 0, moves: "" },
      }));
    }
  }, []);

  useEffect(() => {
    const stopPause = env.lifecycle.onPause(pause);
    const stopBack = env.router.pushBackInterceptor(() => {
      if (runner.current?.over) return false;
      if (runner.current?.paused) resume();
      else pause();
      return true;
    });
    return () => {
      stopPause();
      stopBack();
    };
  }, [env, pause, resume]);

  useEffect(() => {
    if (!handle) return;
    const player = new HumanInput();
    human.current = player;
    const b = launch.battle;
    const flags = { gateSeen: false, ready: false, tower: 100, resultTimer: 0 };
    const coachOn = launch.mode === "level" && launch.levelId === 1 && launch.previousStars === 0;
    const finish = (battle: Battle, moves: string): void => {
      const won = battle.status === WON;
      const mint = services.profile.get().progress.buildings.mint;
      const result = resultOf(battle, launch.previousStars, mint);
      const before = services.profile.get().progress;
      if (launch.mode === "level" && won) {
        services.update((p) =>
          markOnboarded(winLevel(p, launch.levelId, battle.stars, result.score).profile),
        );
      } else if (launch.mode === "daily") {
        services.update(
          (p) =>
            finishDaily(p, launch.date, { won, score: result.score, stars: battle.stars, moves })
              .profile,
        );
      }
      const after = services.profile.get().progress;
      // Only a won campaign level or the scored daily reach the cloud (practice and stress never do).
      if ((launch.mode === "level" && won) || launch.mode === "daily") {
        void reportFinished(env.online, {
          dailyDate: launch.mode === "daily" ? launch.date : null,
          won,
          moves,
        });
      }
      env.feedback.emit(won ? "win" : "lose");
      env.announcer.say(resultLine(won, battle.stars));
      const show = (): void =>
        setOutcome({
          won,
          stars: result.stars,
          score: result.score,
          seconds: Math.round(result.ticks / 60),
          survivors: result.survivors,
          integrity: result.integrity,
          maxIntegrity: battle.stats.maxIntegrity,
          coins: after.coins - before.coins,
          gems: after.gems - before.gems,
          improved: won && result.stars > launch.previousStars,
        });
      flags.resultTimer = window.setTimeout(show, RESULT_DELAY_MS);
    };
    const run = new BattleRunner(b, player.read, {
      ...(launch.mode === "stress" ? { beforeTick: keepStressing } : {}),
      onEvents: (events, battle) => {
        handle.events(events, battle);
        for (const sound of soundsOfEvents(events, battle)) env.feedback.emit(sound);
        for (let k = 0; k < events.length; k += 4) {
          if (events[k] === EV_GATE) flags.gateSeen = true;
          else if (events[k] === EV_LEAK) {
            env.announcer.say(
              `Cannon hit. ${Math.max(0, battle.integrity)} of ${battle.stats.maxIntegrity} integrity left.`,
            );
          }
        }
        const ready = battle.charge >= CHARGE_MAX && battle.stats.champion !== 0;
        if (ready && !flags.ready) {
          env.feedback.emit("ready");
          env.announcer.say("Champion ready.");
        }
        flags.ready = ready;
        const percent = Math.ceil((battle.towerHp * 100) / battle.towerMax);
        if (percent <= 50 && flags.tower > 50) env.announcer.say("Tower at half health.");
        if (percent <= 25 && flags.tower > 25) env.announcer.say("Tower almost down.");
        flags.tower = percent;
      },
      onEnd: (battle) => finish(battle, encodeMoves(run.moves())),
    });
    runner.current = run;
    handle.begin(b);
    const controls = { runner: run, input: player, perf };
    env.hook?.attach(controls);
    perf.reset();
    const frame: MutableFrame = { battle: b, alpha: 0, prevCx: 0, prevChX: 0, prevChY: 0, dtMs: 0 };
    let sinceHud = HUD_INTERVAL_MS;
    let hudValue: HudState | null = null;
    let cancel = (): void => undefined;
    const loop = (now: number): void => {
      const dt = clock.current === 0 ? 0 : now - clock.current;
      clock.current = now;
      const t0 = performance.now();
      run.frame(dt);
      const t1 = performance.now();
      frame.alpha = run.alpha;
      frame.prevCx = run.prevCx;
      frame.prevChX = run.prevChX;
      frame.prevChY = run.prevChY;
      frame.dtMs = Math.min(dt, 100);
      handle.draw(frame);
      const t2 = performance.now();
      if (dt > 0) {
        const s = handle.stats();
        perf.record(dt, t1 - t0, t2 - t1, s.glims, s.enemies);
      }
      sinceHud += dt;
      if (sinceHud >= HUD_INTERVAL_MS || run.over) {
        sinceHud = 0;
        hudValue = nextHud(hudValue, b);
        setHud(hudValue);
        if (coachOn) {
          const state: CoachState = {
            tick: b.tick,
            moved: player.moved,
            gateSeen: flags.gateSeen,
            charge: hudValue.charge,
          };
          setCoach(run.over ? null : coachHint(state));
        }
      }
      cancel = env.frames(loop);
    };
    clock.current = 0;
    cancel = env.frames(loop);
    return () => {
      cancel();
      window.clearTimeout(flags.resultTimer);
      env.hook?.detach(controls);
      runner.current = null;
      human.current = null;
    };
  }, [handle, launch, env, services, perf]);

  return {
    launch,
    hud,
    coach,
    outcome,
    paused,
    perf,
    setHandle,
    input: () => human.current,
    pause,
    resume,
    restart,
  };
};
