import type { PlayerInput } from "@city-drive/app/src/input/types";
import { type CarState, FIXED_DT } from "@city-drive/core";
import type { RaceSim, RaceState } from "@city-racer/core";
import { FLYOVER_SECONDS } from "../render/camera";
import { load, type QualitySetting, type Saved, type Store, save } from "./storage";

export type Screen = "title" | "intro" | "race" | "pause" | "settings" | "credits";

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
  /** The car, for the small map: metres and the unit direction of its nose. */
  x: number;
  z: number;
  fx: number;
  fz: number;
  nextCheckpoint: number;
}

const HZ = 60;
const SHOW_TICKS = 3 * HZ;
const GO_TICKS = HZ;
const RESUME_TICKS = 3 * HZ;
const STUCK_TICKS = 2 * HZ;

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
    this.introDue = options.intro;
    this.current = options.sim.state().car;
    this.previous = this.current;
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
    this.sim.restart();
    this.previous = this.current = this.sim.state().car;
    this.resumeTicks = 0;
    this.goTicks = 0;
    this.stuckTicks = 0;
    this.split = undefined;
    this.banner = undefined;
    this.street = { name: "", ticks: 0 };
    this.splitsSeen = 0;
    this.lapSeen = 1;
    this.options.onRestart?.();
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

  set(change: Partial<{ quality: QualitySetting; autoGas: boolean }>): void {
    Object.assign(this.saved, change);
    save(this.options.store, this.saved);
    this.options.onChange();
  }

  /** One fixed step of 1/60 s. */
  step(): void {
    this.previous = this.current;
    if (this.options.covered?.()) return;
    if (this.screen === "intro") {
      this.introTime += FIXED_DT;
      if (this.introTime >= FLYOVER_SECONDS) this.skipIntro();
      return;
    }
    if (this.screen !== "race") return;
    if (this.resumeTicks > 0) {
      this.resumeTicks--;
      return;
    }
    const input = this.options.input(FIXED_DT);
    const throttle =
      this.options.touch && this.saved.autoGas ? (input.throttle < 0 ? -1 : 1) : input.throttle;
    const before = this.sim.state().lap.countdown;
    this.sim.step({ ...input, throttle });
    const state = this.sim.state();
    this.current = state.car;
    if (state.respawned) this.previous = this.current;
    this.braking = throttle < 0 && state.car.speedKmh > 2;
    if (before > 0 && state.lap.countdown === 0) this.goTicks = GO_TICKS;
    this.follow(state);
  }

  /** Splits, finished laps and street names. */
  private follow(state: RaceState): void {
    if (this.goTicks > 0) this.goTicks--;
    if (this.split && --this.split.ticks <= 0) this.split = undefined;
    if (this.banner && --this.banner.ticks <= 0) this.banner = undefined;
    if (this.street.ticks > 0) this.street.ticks--;
    if (state.pinned) this.stuckTicks = STUCK_TICKS;
    else if (this.stuckTicks > 0) this.stuckTicks--;

    const { circuit } = this.sim.track;
    let name = circuit.streets[0]?.name ?? "";
    for (const street of circuit.streets)
      if (street.from <= state.position.index) name = street.name;
    if (name !== this.street.name) this.street = { name, ticks: SHOW_TICKS };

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
    const { lap, car } = this.sim.state();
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
      x: car.position.x,
      z: car.position.z,
      fx: 2 * (x * z + w * y),
      fz: 1 - 2 * (x * x + y * y),
      nextCheckpoint: lap.next,
    };
  }
}
