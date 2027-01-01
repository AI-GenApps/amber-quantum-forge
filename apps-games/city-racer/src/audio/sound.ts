import { rotateVec } from "@city-drive/core";
import type { ContactEvent, RaceState } from "@city-racer/core";
import type { HudView, Session } from "../game/session";
import { Cues } from "./cues";
import { ramp } from "./mapping";
import { type Scene, SoundStage } from "./stage";
import type { Sounds } from "./synth";

const FORWARD = { x: 0, y: 0, z: 1 };
/** Crashes between others are not heard from further off than this. */
const FAR = 70;
const GESTURES = ["pointerdown", "pointerup", "touchend", "keydown"] as const;

const source = ({ position, velocity }: RaceState["car"]) => ({
  x: position.x,
  z: position.z,
  vx: velocity.x,
  vz: velocity.z,
});

/** What can be heard in a step of the simulation. */
function sceneOf(state: RaceState, live: boolean, throttle: number, braking: boolean): Scene {
  const { car } = state;
  const nose = rotateVec(car.rotation, FORWARD);
  const size = Math.hypot(nose.x, nose.z) || 1;
  return {
    live,
    player: {
      ...source(car),
      fx: nose.x / size,
      fz: nose.z / size,
      kmh: car.speedKmh,
      throttle,
      braking,
      grounded: car.wheelContacts.some((c) => c),
      waiting: state.lap.countdown > 0,
      drifting: state.drifting,
      hit: state.hit,
    },
    rivals: state.rivals.map((r) => ({
      ...source(r.car),
      kmh: r.car.speedKmh,
      drifting: r.drifting,
    })),
    traffic: state.traffic.map(({ x, z, fx, fz, speed }) => ({
      x,
      z,
      vx: fx * speed,
      vz: fz * speed,
    })),
  };
}

/** Plays the game. Silent until the first press, as browsers ask, and when sound is off. */
export class GameSound {
  private context: AudioContext | undefined;
  private stage: SoundStage | undefined;
  private broken = false;
  private readonly cues = new Cues();
  private hazards: boolean[] = [];
  private pushing = false;

  constructor(
    private readonly sounds: Sounds,
    private on: boolean,
  ) {}

  /** Starts on a press, and again if the phone took the sound away (a call, for one). */
  listen(target: EventTarget): void {
    for (const name of GESTURES) target.addEventListener(name, () => this.wake(), true);
  }

  private wake(): void {
    if (!this.on || this.broken) return;
    try {
      this.context ??= new AudioContext({ latencyHint: "interactive" });
      this.stage ??= new SoundStage(this.context, this.sounds);
    } catch (error) {
      this.broken = true;
      console.warn("This browser gave no sound; the game stays silent", error);
      return;
    }
    if (this.context.state !== "running" && !document.hidden)
      this.context.resume().catch((error: unknown) => {
        console.warn("Sound could not start; the next press tries again", error);
      });
  }

  set(on: boolean): void {
    if (on === this.on) return;
    this.on = on;
    this.stage?.setVolume(on ? 1 : 0);
    if (on) this.wake();
  }

  /** The page went out of sight, or came back. */
  hide(hidden: boolean): void {
    const { context } = this;
    if (!context) return;
    (hidden ? context.suspend() : context.resume()).catch((error: unknown) => {
      console.warn("Sound could not be paused or resumed", error);
    });
  }

  restart(): void {
    this.stage?.reset();
    this.hazards = [];
    this.pushing = false;
  }

  tap(): void {
    this.stage?.play("tap", 0.25);
  }

  /** Once a frame, with the knocks since the last one. */
  frame(seconds: number, session: Session, knocks: readonly ContactEvent[]): void {
    const { stage } = this;
    if (!stage || !this.on) return;
    const state = session.sim.state();
    stage.update(seconds, sceneOf(state, session.running, session.throttle, session.braking));
    const { x, z } = state.car.position;
    for (const knock of knocks) {
      const away = Math.hypot(knock.x - x, knock.z - z);
      stage.bang(knock.speed, knock.player ? 1 : 0.7 * (1 - ramp(away, 5, FAR)) ** 2);
    }
    state.traffic.forEach((car, i) => {
      const near = 1 - ramp(Math.hypot(car.x - x, car.z - z), 8, 60);
      if (car.hazard && this.hazards[i] === false && near > 0)
        stage.play("horn", 0.35 * near, 0.9 + (i % 4) * 0.07);
      this.hazards[i] = car.hazard;
    });
    if (state.pushed && !this.pushing) stage.play("whoosh", 0.35);
    this.pushing = state.pushed;
  }

  /** As often as the overlay is drawn. */
  hud(session: Session, hud: HudView): void {
    for (const cue of this.cues.next(session.screen, hud, session.results()?.place))
      this.stage?.play(cue, 0.4);
  }
}
