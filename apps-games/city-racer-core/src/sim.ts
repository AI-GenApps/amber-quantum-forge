import {
  type Car,
  type CarInput,
  type CarState,
  createCar,
  hashNumbers,
  loadRapier,
  NEUTRAL_INPUT,
  PhysicsWorld,
  type Pose,
  quatFromForward,
  RespawnDetector,
  uprightness,
} from "@city-drive/core";
import { Racer } from "./car/racer";
import { RACER } from "./car/spec";
import { Lap, type LapState } from "./lap/lap";
import type { CityMap } from "./map/format";
import type { PLAYERS } from "./race/levels";
import { gridSlot, groundOnlyWheels, Race } from "./race/race";
import { racingLine } from "./race/racingLine";
import type {
  ContactEvent,
  RaceSetup,
  RivalId,
  RivalState,
  Standing,
  TrafficState,
} from "./race/types";
import { Track, type TrackPosition } from "./track/track";

export interface RaceInput extends CarInput {
  /** Put the car back on the road. */
  reset: boolean;
}

export interface RaceState {
  car: CarState;
  position: TrackPosition;
  lap: LapState;
  drifting: boolean;
  /** Being pushed out of a good drift. */
  pushed: boolean;
  /** Speed (m/s) a wall took off the car this step. 0 when nothing was hit. */
  hit: number;
  /** True for the step in which the car was put back on the road. */
  respawned: boolean;
  /** True once the gas has held the car against a wall, going nowhere, for a moment. */
  pinned: boolean;
  /** The rest stays empty in a time trial. */
  rivals: RivalState[];
  traffic: TrafficState[];
  /** First place first. */
  standings: Standing[];
  contacts: ContactEvent[];
  /** The player has crossed the line after the last lap. */
  finished: boolean;
  /** Seconds to the car ahead, or negative to the one behind when leading. */
  gap: { id: RivalId; seconds: number } | undefined;
  /** A rival close behind the player. */
  behind: RivalId | undefined;
}

/** The mode a simulation starts in when none is asked for. */
export const TRIAL: RaceSetup = { mode: "trial", difficulty: "easy", seed: 0, laps: 3 };

const GRID_BEHIND = 12;
const RESET_HEIGHT = 0.8;
const FALLEN = -2;
const OUTSIDE = 1;
/** Rest height of the chassis centre, used for the grid slot. */
const GRID_HEIGHT = 0.9;
const PINNED_KMH = 5;
const PINNED_TICKS = 42;

/** The whole simulation at 60 steps a second: a time trial alone, or a race with others. */
export class RaceSim {
  physics!: PhysicsWorld;
  car!: Car;
  setup: RaceSetup;
  private racer!: Racer;
  private lap!: Lap;
  private race: Race | undefined;
  private recovery = newRecovery();
  private current!: RaceState;
  private good = 0;
  private pinnedTicks = 0;

  private constructor(
    private readonly rapier: Awaited<ReturnType<typeof loadRapier>>,
    readonly track: Track,
    setup: RaceSetup,
  ) {
    this.setup = setup;
    this.build();
  }

  static async create(map: CityMap, setup: RaceSetup = TRIAL): Promise<RaceSim> {
    const rapier = await loadRapier();
    const track = new Track(map.circuit);
    // Takes a moment, so it is done with the loading rather than at the first race.
    racingLine(track, 0.5);
    return new RaceSim(rapier, track, setup);
  }

  /** A fresh world, so the same setup and seed always start exactly alike. */
  private build(): void {
    const racing = this.setup.mode === "race";
    const physics = new PhysicsWorld(this.rapier);
    physics.addGround();
    if (racing) groundOnlyWheels(physics);
    const car = createCar(physics, RACER, racing ? gridSlot(this.track, 3) : gridPose(this.track));
    this.physics = physics;
    this.car = car;
    this.racer = new Racer(physics, car, this.track);
    this.lap = new Lap(this.track);
    this.race = racing
      ? new Race(physics, this.track, this.setup, { car, racer: this.racer, lap: this.lap })
      : undefined;
    this.recovery = newRecovery();
    this.pinnedTicks = 0;
    this.current = undefined as unknown as RaceState;
    this.read(0, false);
    this.good = this.current.position.index;
  }

  state(): RaceState {
    return this.current;
  }

  step(input: RaceInput): void {
    const { race } = this;
    const counting = this.lap.counting;
    const home = this.current.finished;
    let drive: CarInput = counting ? NEUTRAL_INPUT : input;
    let respawned = false;
    if (input.reset && !counting && !home) respawned = this.respawn();
    race?.before(counting, this.physics.dt);
    if (race && home) drive = race.coast(this.physics.dt);
    this.racer.applyInput(drive, this.current.car, this.current.position);
    this.physics.step();
    this.physics.drainCollisionImpulses();
    race?.solve();
    this.read(this.racer.hit, respawned);
    const { car, position } = this.current;
    const speed = car.velocity.x * position.tx + car.velocity.z * position.tz;
    this.lap.step(position, speed);
    this.current.lap = this.lap.state();
    if (race) {
      race.player.state = car;
      race.player.position = position;
      race.player.good = this.good;
      race.rules(counting, this.physics.dt);
      this.describe(race);
    }
    const pressing =
      this.racer.touching && drive.throttle > 0 && Math.abs(car.speedKmh) < PINNED_KMH;
    this.pinnedTicks = pressing ? this.pinnedTicks + 1 : 0;
    this.current.pinned = this.pinnedTicks >= PINNED_TICKS;

    const lost =
      car.position.y < FALLEN ||
      position.offset > position.right + OUTSIDE ||
      position.offset < -position.left - OUTSIDE;
    const reason = this.recovery.update(this.physics.dt, {
      rotation: car.rotation,
      speedKmh: car.speedKmh,
      throttle: drive.throttle,
    });
    if (lost || reason) {
      this.respawn();
      this.current.respawned = true;
    } else if (
      speed > 3 &&
      uprightness(car.rotation) > 0.9 &&
      car.wheelContacts.every((c) => c) &&
      Math.abs(position.offset) < Math.min(position.left, position.right)
    ) {
      this.good = position.index;
    }
  }

  /** Put the car at a pose, as a reset does. Tests and dev screenshots use it. */
  place(pose: Pose): void {
    this.car.respawn(pose);
    this.racer.reset();
    this.recovery.reset();
    this.lap.relocate();
    this.pinnedTicks = 0;
    this.read(0, false);
    this.good = this.current.position.index;
    if (this.race) {
      this.race.player.state = this.current.car;
      this.race.player.position = this.current.position;
    }
  }

  /** Back to the grid, changing mode, level or seed if a setup is given. */
  restart(setup: RaceSetup = this.setup): void {
    const fresh = setup.mode === "race" || this.setup.mode === "race";
    this.setup = setup;
    if (fresh) {
      this.physics.dispose();
      this.build();
      return;
    }
    this.place(gridPose(this.track));
    this.lap.restart();
    this.current.lap = this.lap.state();
  }

  /** A scripted player that avoids the others, for tests and the dev build. Race only. */
  script(profile: keyof typeof PLAYERS): () => CarInput {
    if (!this.race) throw new Error("Scripted players need a race");
    // Bound to this race: ask again after a restart.
    return this.race.script(profile);
  }

  private describe(race: Race): void {
    Object.assign(this.current, {
      rivals: race.rivalStates(),
      traffic: race.trafficStates(),
      standings: race.standings(),
      contacts: race.contacts,
      finished: race.player.progress.finished !== undefined,
      gap: race.gap(),
      behind: race.behind(),
    });
  }

  private respawn(): boolean {
    if (this.race) {
      this.race.player.good = this.good;
      this.race.reset(this.race.player);
      this.good = this.race.player.good;
      this.recovery.reset();
      this.pinnedTicks = 0;
      this.read(0, true);
      return true;
    }
    const p = this.track.point(this.good);
    const d = this.track.direction(this.good);
    this.car.respawn({
      position: { x: p.x, y: RESET_HEIGHT, z: p.z },
      rotation: quatFromForward(d.x, d.z),
    });
    this.racer.reset();
    this.recovery.reset();
    this.lap.relocate();
    this.pinnedTicks = 0;
    this.read(0, true);
    return true;
  }

  private read(hit: number, respawned: boolean): void {
    const car = this.car.state();
    const hint = respawned ? undefined : this.current?.position.index;
    const position = this.track.locate(car.position.x, car.position.z, hint);
    this.current = {
      car,
      position,
      lap: this.lap.state(),
      drifting: this.racer.drifting,
      pushed: this.racer.boost > 0,
      hit,
      respawned,
      pinned: false,
      rivals: [],
      traffic: [],
      standings: [],
      contacts: [],
      finished: false,
      gap: undefined,
      behind: undefined,
    };
    if (this.race) this.describe(this.race);
  }

  hash(): string {
    const { lap } = this.current;
    const own = `${this.car.hash()}-${hashNumbers([lap.time, lap.lap, lap.next, lap.countdown])}`;
    if (!this.race) return own;
    const rivals = this.race.rivals.map((r) => r.car.hash()).join("-");
    return `${own}-${rivals}-${hashNumbers(this.race.numbers())}`;
  }

  dispose(): void {
    this.physics.dispose();
  }
}

/** Standing, 12 m behind the line. */
export function gridPose(track: Track): Pose {
  const p = track.at(track.length - GRID_BEHIND);
  return {
    position: { x: p.x, y: GRID_HEIGHT, z: p.z },
    rotation: quatFromForward(p.tx, p.tz),
  };
}

function newRecovery(): RespawnDetector {
  return new RespawnDetector({
    flipAngleDeg: 70,
    flipSeconds: 1.2,
    stuckSpeedKmh: 1,
    stuckThrottle: 0.95,
    stuckSeconds: 1.5,
  });
}
