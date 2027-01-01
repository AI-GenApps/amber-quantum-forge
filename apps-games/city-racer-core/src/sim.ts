import {
  type Car,
  type CarInput,
  type CarState,
  createCar,
  createPhysicsWorld,
  hashNumbers,
  NEUTRAL_INPUT,
  type PhysicsWorld,
  type Pose,
  quatFromForward,
  RespawnDetector,
  uprightness,
} from "@city-drive/core";
import { Racer } from "./car/racer";
import { RACER } from "./car/spec";
import { Lap, type LapState } from "./lap/lap";
import type { CityMap } from "./map/format";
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
  /** Speed (m/s) a wall took off the car this step. 0 when nothing was hit. */
  hit: number;
  /** True for the step in which the car was put back on the road. */
  respawned: boolean;
  /** True once the gas has held the car against a wall, going nowhere, for a moment. */
  pinned: boolean;
}

const GRID_BEHIND = 12;
const RESET_HEIGHT = 0.8;
const FALLEN = -2;
const OUTSIDE = 1;
/** Rest height of the chassis centre, used for the grid slot. */
const GRID_HEIGHT = 0.9;
const PINNED_KMH = 5;
const PINNED_TICKS = 42;

/** The whole simulation: flat ground, walls, one car and the lap rules, at 60 steps a second. */
export class RaceSim {
  private readonly lap: Lap;
  private readonly recovery = new RespawnDetector({
    flipAngleDeg: 70,
    flipSeconds: 1.2,
    stuckSpeedKmh: 1,
    stuckThrottle: 0.95,
    stuckSeconds: 1.5,
  });
  private current!: RaceState;
  private good = 0;
  private pinnedTicks = 0;

  private constructor(
    readonly physics: PhysicsWorld,
    readonly track: Track,
    readonly car: Car,
    private readonly racer: Racer,
  ) {
    this.lap = new Lap(track);
    this.read(0, false);
  }

  static async create(map: CityMap): Promise<RaceSim> {
    const physics = await createPhysicsWorld();
    const track = new Track(map.circuit);
    physics.addGround();
    const car = createCar(physics, RACER, gridPose(track));
    return new RaceSim(physics, track, car, new Racer(physics, car, track));
  }

  state(): RaceState {
    return this.current;
  }

  step(input: RaceInput): void {
    const drive = this.lap.counting ? NEUTRAL_INPUT : input;
    let respawned = false;
    if (input.reset && !this.lap.counting) respawned = this.respawn();
    this.racer.applyInput(drive, this.current.car, this.current.position);
    this.physics.step();
    this.physics.drainCollisionImpulses();
    this.read(this.racer.hit, respawned);
    const { car, position } = this.current;
    const speed = car.velocity.x * position.tx + car.velocity.z * position.tz;
    this.lap.step(position, speed);
    this.current.lap = this.lap.state();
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
  }

  restart(): void {
    this.place(gridPose(this.track));
    this.lap.restart();
    this.current.lap = this.lap.state();
  }

  private respawn(): boolean {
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
      hit,
      respawned,
      pinned: false,
    };
  }

  hash(): string {
    const { lap } = this.current;
    return `${this.car.hash()}-${hashNumbers([lap.time, lap.lap, lap.next, lap.countdown])}`;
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
