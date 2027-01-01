import type { PlayerInput } from "@city-drive/app/src/input/types";
import { type CarState, FIXED_DT } from "@city-drive/core";
import {
  type ContactEvent,
  type CornerCue,
  CornerGuide,
  type Difficulty,
  type RaceMode,
  type RaceSetup,
  type RaceSim,
  type RaceState,
  type RivalState,
  rightOf,
  type TrafficState,
} from "@city-racer/core";
import { FLYOVER_SECONDS } from "../render/camera";
import { type RaceHud, RaceWatch, type Results, results } from "./raceView";
import { load, type Saved, type Setting, type Store, save } from "./storage";

export type Screen = "title" | "intro" | "race" | "pause" | "settings" | "credits" | "results";

export interface HudView {
  kmh: number;
  lap: number;
  time: number;
  best: number | undefined;
  last: number | undefined;
  /** Seconds against the best lap at the checkpoint just passed. */
  split: number | undefined;
  street: string | undefined;
  banner: { time: number; best: boolean } | undefined;
  countdown: number;
  go: boolean;
  wrongWay: boolean;
  /** The car is against a wall: say how to get off it. */
  stuck: boolean;
  /** What to do about the sharp corner ahead. */
  corner: CornerCue | undefined;
  /** The car, for the small map: metres and the unit direction of its nose. */
  x: number;
  z: number;
  fx: number;
  fz: number;
  nextCheckpoint: number;
  /** Nothing in a time trial. */
  race: RaceHud | undefined;
}

const HZ = 60;
const SHOW_TICKS = 3 * HZ;
const GO_TICKS = HZ;
const RESUME_TICKS = 3 * HZ;
const STUCK_TICKS = 2 * HZ;
/** The car drives on this long after the flag before the results come up. */
const RESULTS_TICKS = 3 * HZ;
/** Sparks come from a wall that takes off more than this, m/s. */
const SCRAPE = 4;
const LAPS = 3;

export interface SessionOptions {
  sim: RaceSim;
  /** Read once per fixed step. */
  input: (dt: number) => PlayerInput;
  store: Store | undefined;
  /** True while the on-screen buttons are shown. */
  touch: boolean;
  intro: boolean;
  onChange: () => void;
  onRestart?: () => void;
  /** True while something hides the game, so nothing may move. */
  covered?: () => boolean;
  /** A new number for each new race. */
  seed?: () => number;
}

/** Which screen is up, the fixed step, and what the HUD says. It draws nothing. */
export class Session {
  screen: Screen = "title";
  readonly saved: Saved;
  previous: CarState;
  current: CarState;
  /** Seconds into the opening shot. */
  introTime = 0;
  braking = false;
  /** The gas as the car last had it, for the ears. */
  throttle = 0;
  previousRivals: RivalState[] = [];
  rivals: RivalState[] = [];
  previousTraffic: TrafficState[] = [];
  traffic: TrafficState[] = [];
  /** The button the title should start on, after "Change level". */
  focusLevel = false;
  private knocks: ContactEvent[] = [];
  private watch = new RaceWatch();
  private readonly guide: CornerGuide;
  private corner: CornerCue | undefined;
  private result: Results | undefined;
  private homeTicks = 0;
  private seed: number;
  private returnTo: "title" | "pause" = "title";
  private introDue: boolean;
  private resumeTicks = 0;
  private goTicks = 0;
  private stuckTicks = 0;
  private split: { value: number; ticks: number } | undefined;
  private street = { name: "", ticks: 0 };
  private banner: { time: number; best: boolean; ticks: number } | undefined;
  private splitsSeen = 0;
  private lapSeen = 1;

  constructor(private readonly options: SessionOptions) {
    this.saved = load(options.store);
    this.guide = new CornerGuide(options.sim.track);
    this.introDue = options.intro;
    this.seed = options.seed?.() ?? 1;
    if (this.saved.mode === "race") options.sim.restart(this.setup());
    this.current = options.sim.state().car;
    this.previous = this.current;
    this.followOthers(options.sim.state());
  }

  get sim(): RaceSim {
    return this.options.sim;
  }

  /** True while the world is moving. */
  get running(): boolean {
    return this.screen === "race" && this.resumeTicks === 0;
  }

  private go(screen: Screen): void {
    this.screen = screen;
    this.options.onChange();
  }

  private setup(): RaceSetup {
    const { mode, difficulty } = this.saved;
    return { mode, difficulty, seed: this.seed, laps: LAPS };
  }

  /** The mode or level picked on the title: the grid behind it changes with it. */
  choose(change: { mode?: RaceMode; difficulty?: Difficulty }): void {
    if (this.screen !== "title") return;
    Object.assign(this.saved, change);
    save(this.options.store, this.saved);
    this.reset(this.setup());
    this.options.onChange();
  }

  /** The same level again with new rivals' luck, or the level up from it. */
  rematch(difficulty = this.saved.difficulty): void {
    if (this.screen !== "results") return;
    this.saved.difficulty = difficulty;
    save(this.options.store, this.saved);
    this.seed = this.options.seed?.() ?? this.seed + 1;
    this.reset(this.setup());
    this.go("race");
  }

  /** Back to the title with a fresh grid. */
  quit(toLevels = false): void {
    if (this.screen !== "results" && this.screen !== "pause") return;
    this.focusLevel = toLevels;
    this.seed = this.options.seed?.() ?? this.seed + 1;
    this.reset(this.setup());
    this.go("title");
  }

  results(): Results | undefined {
    return this.result;
  }

  /** Knocks between vehicles since this was last asked. */
  takeKnocks(): ContactEvent[] {
    const taken = this.knocks;
    this.knocks = [];
    return taken;
  }

  private reset(setup: RaceSetup): void {
    this.sim.restart(setup);
    const state = this.sim.state();
    this.previous = this.current = state.car;
    this.rivals = [];
    this.traffic = [];
    this.followOthers(state);
    this.knocks = [];
    this.watch = new RaceWatch();
    this.guide.reset();
    this.corner = undefined;
    this.result = undefined;
    this.homeTicks = 0;
    this.resumeTicks = 0;
    this.goTicks = 0;
    this.stuckTicks = 0;
    this.split = undefined;
    this.banner = undefined;
    this.street = { name: "", ticks: 0 };
    this.splitsSeen = 0;
    this.lapSeen = 1;
    this.braking = false;
    this.throttle = 0;
    this.options.onRestart?.();
  }

  /** Keep the last two states of the others, to draw between them. */
  private followOthers(state: RaceState): void {
    this.previousRivals = this.rivals.length ? this.rivals : state.rivals;
    this.previousTraffic = this.traffic.length ? this.traffic : state.traffic;
    this.rivals = state.rivals;
    this.traffic = state.traffic;
  }

  drive(): void {
    if (this.screen !== "title") return;
    this.options.input(FIXED_DT);
    if (this.introDue) {
      this.introDue = false;
      this.introTime = 0;
      this.go("intro");
    } else this.go("race");
  }

  skipIntro(): void {
    if (this.screen === "intro") this.go("race");
  }

  pause(): void {
    if (this.screen === "race") this.go("pause");
  }

  resume(): void {
    if (this.screen !== "pause") return;
    this.options.input(FIXED_DT);
    // The start countdown is still running if the pause came during it.
    this.resumeTicks = this.sim.state().lap.countdown > 0 ? 0 : RESUME_TICKS;
    this.go("race");
  }

  restart(): void {
    this.reset(this.setup());
    this.go("race");
  }

  open(screen: "settings" | "credits"): void {
    if (this.screen === "title" || this.screen === "pause") this.returnTo = this.screen;
    this.go(screen);
  }

  back(): void {
    if (this.screen === "settings" || this.screen === "credits") this.go(this.returnTo);
    else if (this.screen === "pause") this.resume();
    else if (this.screen === "intro") this.skipIntro();
  }

  /** The pause key and button. */
  togglePause(): void {
    if (this.screen === "race") this.pause();
    else this.back();
  }

  set(change: Partial<Pick<Saved, Setting>>): void {
    Object.assign(this.saved, change);
    save(this.options.store, this.saved);
    this.options.onChange();
  }

  /** One fixed step of 1/60 s. */
  step(): void {
    this.previous = this.current;
    this.previousRivals = this.rivals;
    this.previousTraffic = this.traffic;
    if (this.options.covered?.()) return;
    if (this.screen === "intro") {
      this.introTime += FIXED_DT;
      if (this.introTime >= FLYOVER_SECONDS) this.skipIntro();
      return;
    }
    if (this.screen !== "race" && this.screen !== "results") return;
    if (this.resumeTicks > 0) {
      this.resumeTicks--;
      return;
    }
    const input = this.options.input(FIXED_DT);
    let throttle =
      this.options.touch && this.saved.autoGas ? (input.throttle < 0 ? -1 : 1) : input.throttle;
    if (this.saved.autoBrake && this.corner?.action === "brake") throttle = -1;
    this.throttle = throttle;
    const before = this.sim.state().lap.countdown;
    this.sim.step({ ...input, throttle });
    const state = this.sim.state();
    this.current = state.car;
    if (state.respawned) this.previous = this.current;
    this.braking = throttle < 0 && state.car.speedKmh > 2 && !state.finished;
    this.corner =
      state.lap.countdown > 0 || state.lap.wrongWay || state.finished
        ? undefined
        : this.guide.step(state.car, state.position);
    this.followOthers(state);
    this.knocks.push(...state.contacts);
    this.scrape(state.hit, state.car, true);
    for (const rival of state.rivals) this.scrape(rival.hit, rival.car, false);
    if (this.knocks.length > 20) this.knocks.splice(0, this.knocks.length - 20);
    if (before > 0 && state.lap.countdown === 0) this.goTicks = GO_TICKS;
    if (this.saved.mode === "race") this.followRace(state, before > 0);
    else this.follow(state);
  }

  /** A hard touch of a wall throws sparks from that side of the car. */
  private scrape(hit: number, { position }: CarState, player: boolean): void {
    if (hit < SCRAPE) return;
    const { offset, tx, tz } = this.sim.track.locate(position.x, position.z);
    const side = rightOf(tx, tz);
    const out = Math.sign(offset);
    this.knocks.push({
      x: position.x + side.x * out,
      z: position.z + side.z * out,
      speed: hit,
      player,
    });
  }

  /** Places, messages and the results once the flag has fallen. */
  private followRace(state: RaceState, counting: boolean): void {
    if (this.goTicks > 0) this.goTicks--;
    this.followStreet(state, 2 * HZ);
    this.watch.step(state, counting, LAPS);
    if (!state.finished) return;
    // The others' times come in behind the panel.
    const first = this.result === undefined;
    this.result = results(state, this.saved.difficulty);
    if (first) this.record(this.result);
    if (this.screen === "race" && ++this.homeTicks >= RESULTS_TICKS) this.go("results");
  }

  private record({ place, time }: Results): void {
    const { id } = this.sim.track.circuit;
    const level = this.saved.difficulty;
    const best = this.saved.races[id]?.[level];
    this.saved.races[id] = {
      ...this.saved.races[id],
      [level]: {
        place: Math.min(place, best?.place ?? place),
        time: Math.min(time, best?.time ?? time),
      },
    };
    save(this.options.store, this.saved);
  }

  private followStreet(state: RaceState, ticks: number): void {
    if (this.street.ticks > 0) this.street.ticks--;
    if (state.pinned) this.stuckTicks = STUCK_TICKS;
    else if (this.stuckTicks > 0) this.stuckTicks--;

    const { circuit } = this.sim.track;
    let name = circuit.streets[0]?.name ?? "";
    for (const street of circuit.streets)
      if (street.from <= state.position.index) name = street.name;
    if (name !== this.street.name) this.street = { name, ticks };
  }

  /** Splits, finished laps and street names. */
  private follow(state: RaceState): void {
    if (this.goTicks > 0) this.goTicks--;
    if (this.split && --this.split.ticks <= 0) this.split = undefined;
    if (this.banner && --this.banner.ticks <= 0) this.banner = undefined;
    this.followStreet(state, SHOW_TICKS);

    const { circuit } = this.sim.track;
    const { lap } = state;
    const best = this.saved.best[circuit.id];
    if (lap.lap > this.lapSeen && lap.last) {
      this.lapSeen = lap.lap;
      this.splitsSeen = 0;
      const record = !best || lap.last.time < best.time;
      if (best) this.split = { value: lap.last.time - best.time, ticks: SHOW_TICKS };
      this.banner = { time: lap.last.time, best: record, ticks: SHOW_TICKS };
      if (record) {
        this.saved.best[circuit.id] = lap.last;
        save(this.options.store, this.saved);
      }
    } else if (lap.splits.length > this.splitsSeen) {
      this.splitsSeen = lap.splits.length;
      const mine = lap.splits.at(-1) as number;
      const theirs = best?.splits[lap.splits.length - 1];
      if (theirs !== undefined) this.split = { value: mine - theirs, ticks: SHOW_TICKS };
    }
  }

  hud(): HudView {
    const state = this.sim.state();
    const { lap, car } = state;
    const { x, y, z, w } = car.rotation;
    const resuming = Math.ceil(this.resumeTicks / HZ);
    return {
      kmh: Math.round(Math.abs(car.speedKmh)),
      lap: lap.lap,
      time: lap.time,
      best: this.saved.best[this.sim.track.circuit.id]?.time,
      last: lap.last?.time,
      split: this.split?.value,
      street: this.street.ticks > 0 ? this.street.name : undefined,
      banner: this.banner && { time: this.banner.time, best: this.banner.best },
      countdown: resuming || lap.countdown,
      go: this.goTicks > 0,
      wrongWay: lap.wrongWay,
      stuck: this.stuckTicks > 0,
      corner: this.saved.cornerSigns && this.stuckTicks === 0 ? this.corner : undefined,
      x: car.position.x,
      z: car.position.z,
      fx: 2 * (x * z + w * y),
      fz: 1 - 2 * (x * x + y * y),
      nextCheckpoint: lap.next,
      race: this.saved.mode === "race" ? this.watch.hud(state, LAPS) : undefined,
    };
  }
}
