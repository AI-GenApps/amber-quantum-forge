import {
  type Car,
  type CarInput,
  type CarState,
  createCar,
  NEUTRAL_INPUT,
  type PhysicsWorld,
  type Pose,
  quatFromForward,
  rotateVec,
  uprightness,
} from "@city-drive/core";
import { Racer } from "../car/racer";
import { RACER } from "../car/spec";
import { Lap } from "../lap/lap";
import { rightOf, type Track, type TrackPosition } from "../track/track";
import { type Box, collide, overlap } from "./contact";
import { Driver, HALF_LENGTH, HALF_WIDTH, type Obstacle, wrap } from "./driver";
import { CATCH_UP, LEVELS, type Level, PLAYERS, type Profile, ROUTE_PACE } from "./levels";
import { random } from "./random";
import { order, Progress } from "./standings";
import { Traffic, type Vehicle } from "./traffic";
import {
  type ContactEvent,
  type RaceSetup,
  RIVALS,
  type RivalId,
  type RivalState,
  type Standing,
  type TrafficState,
} from "./types";

const HZ = 60;
const GRID = { first: 12, step: 8, side: 2.2, height: 0.9 };
const RESET = { height: 0.8, back: 6, ahead: 12, behind: 8, seconds: 2, ghost: 1.5 };
/** A rival still this slow (km/h) after backing out is put back on the road. */
const STUCK = { kmh: 8, seconds: 4.5 };
/** A rival that gains less than this in this long is put down ahead of whatever holds it. */
const PROGRESS = { metres: 5, seconds: 8, slow: 2, within: 60, clear: 8, step: 6 };
const WRONG_SECONDS = 2;
const PAIR = { speed: 20 / 3.6, seconds: 2, near: 0.1 };
const SLIPSTREAM = { speed: 120 / 3.6, from: 3, to: 22, side: 1.1, push: 1.5, rise: 1 };
/** Closing speed worth a spark. */
const LOUD = 1.5;
/** Seconds the others race on before their times are worked out. */
const WAIT = 20;
/** The drive after the flag. */
const GENTLE: Profile = { line: 0.5, corner: 0.6, braking: 7, top: 22 };
const FORWARD = { x: 0, y: 0, z: 1 };
const CAR_GROUP = (0x0002 << 16) | 0x0001;
/** Wheel rays see the ground and no car. */
const GROUND_ONLY = (0x0001 << 16) | 0x0001;

/** Cars meet only the ground in the physics engine; `Race` solves what happens between them. */
export function groundOnlyWheels(physics: PhysicsWorld): void {
  const { world } = physics;
  const create = world.createVehicleController.bind(world);
  world.createVehicleController = (chassis) => {
    const controller = create(chassis);
    const update = controller.updateVehicle.bind(controller);
    controller.updateVehicle = (dt, flags) => update(dt, flags, GROUND_ONLY);
    return controller;
  };
}

/** Where a car waits: slot 0 in front. */
export function gridSlot(track: Track, slot: number): Pose {
  const p = track.at(track.length - GRID.first - slot * GRID.step);
  const r = rightOf(p.tx, p.tz);
  const side = slot % 2 === 0 ? -GRID.side : GRID.side;
  return {
    position: { x: p.x + r.x * side, y: GRID.height, z: p.z + r.z * side },
    rotation: quatFromForward(p.tx, p.tz),
  };
}

export interface Entrant {
  readonly id: RivalId | "player";
  readonly car: Car;
  readonly racer: Racer;
  readonly lap: Lap;
  readonly progress: Progress;
  state: CarState;
  position: TrackPosition;
  /** Last place it drove cleanly. */
  good: number;
  /** Seconds left of touching nothing. */
  ghost: number;
  charge: number;
}

interface Rival extends Entrant {
  readonly id: RivalId;
  readonly driver: Driver;
  /** Ticks after GO before it moves. */
  readonly delay: number;
  pace: number;
  slow: number;
  wrong: number;
  /** The furthest it had raced when it last gained ground, and the tick it did. */
  mark: { distance: number; tick: number };
  input: CarInput;
  respawned: boolean;
}

/** Everything a race has that a time trial does not: rivals, traffic, contacts and places. */
export class Race {
  readonly level: Level;
  readonly traffic: Traffic;
  readonly player: Entrant;
  readonly rivals: Rival[];
  contacts: ContactEvent[] = [];
  /** Ticks since GO. */
  tick = 0;
  private places: Entrant[];
  private gentle: Driver;
  private readonly pairs = new Map<string, number>();

  constructor(
    physics: PhysicsWorld,
    private readonly track: Track,
    readonly setup: RaceSetup,
    player: { car: Car; racer: Racer; lap: Lap },
  ) {
    this.level = LEVELS[setup.difficulty];
    const faster = ROUTE_PACE[track.circuit.id]?.[setup.difficulty];
    const rng = random(setup.seed);
    this.player = this.entrant("player", player.car, player.racer, player.lap);
    this.rivals = RIVALS.map((id, i) => {
      const car = createCar(physics, RACER, gridSlot(track, i));
      const racer = new Racer(physics, car, track);
      const own = random(Math.floor(rng() * 4294967296));
      const pace = this.level.rivals[i as 0 | 1 | 2];
      const profile = {
        line: 0.5,
        ...pace,
        corner: pace.corner * (faster?.corner ?? 1),
        top: pace.top * (faster?.top ?? 1),
      };
      const entrant = this.entrant(id, car, racer, new Lap(track));
      return {
        ...entrant,
        mark: { distance: entrant.progress.distance, tick: 0 },
        id,
        driver: new Driver(track, profile, own, this.level.mistakeEvery),
        delay: Math.round((0.1 + own() * 0.25) * HZ),
        pace: 1,
        slow: 0,
        wrong: 0,
        input: NEUTRAL_INPUT,
        respawned: false,
      };
    });
    for (const entry of this.entrants())
      physics.world.getCollider(entry.car.colliderHandle).setCollisionGroups(CAR_GROUP);
    this.traffic = new Traffic(track, this.level.traffic, rng);
    this.places = [...this.rivals, this.player];
    this.gentle = new Driver(track, GENTLE, rng);
  }

  private entrant(id: RivalId | "player", car: Car, racer: Racer, lap: Lap): Entrant {
    const state = car.state();
    const position = this.track.locate(state.position.x, state.position.z);
    const progress = new Progress(this.track);
    progress.update(lap.state(), position.along, 0);
    return {
      id,
      car,
      racer,
      lap,
      progress,
      state,
      position,
      good: position.index,
      ghost: 0,
      charge: 0,
    };
  }

  private entrants(): Entrant[] {
    return [this.player, ...this.rivals];
  }

  private obstacle(entry: Entrant): Obstacle {
    const { state, position } = entry;
    return {
      along: position.along,
      offset: position.offset,
      speed: state.velocity.x * position.tx + state.velocity.z * position.tz,
      halfLength: HALF_LENGTH,
      halfWidth: HALF_WIDTH,
      ghost: entry.ghost > 0,
    };
  }

  /** Everything on the road but one car. */
  others(self: Entrant): Obstacle[] {
    return [
      ...this.entrants()
        .filter((entry) => entry !== self)
        .map((entry) => this.obstacle(entry)),
      ...this.traffic.list,
    ];
  }

  /** What the player's car does once it has crossed the line. */
  coast(dt: number): CarInput {
    return this.gentle.drive(
      this.player.state,
      this.player.position,
      this.others(this.player),
      1,
      dt,
    );
  }

  /** Before the physics step: the rivals decide, the traffic moves. */
  before(counting: boolean, dt: number): void {
    const racers = this.entrants().map((entry) => this.obstacle(entry));
    for (const [i, rival] of this.rivals.entries()) {
      const started = !counting && this.tick >= rival.delay;
      rival.input = NEUTRAL_INPUT;
      if (started) {
        const others = [...racers.filter((_, k) => k !== i + 1), ...this.traffic.list];
        const pace = rival.progress.finished === undefined ? rival.pace : 0.6;
        rival.input = rival.driver.drive(rival.state, rival.position, others, pace, dt);
      }
      rival.racer.applyInput(rival.input, rival.state, rival.position);
    }
    for (const entry of this.entrants()) this.slipstream(entry, dt);
    this.traffic.step(racers, dt);
  }

  private slipstream(entry: Entrant, dt: number): void {
    const { state, position } = entry;
    const speed = Math.sqrt(state.velocity.x ** 2 + state.velocity.z ** 2);
    const towed = (along: number, offset: number) => {
      const gap = wrap(along - position.along, this.track.length);
      return (
        gap >= SLIPSTREAM.from &&
        gap <= SLIPSTREAM.to &&
        Math.abs(offset - position.offset) <= SLIPSTREAM.side
      );
    };
    const behind =
      speed > SLIPSTREAM.speed &&
      entry.ghost <= 0 &&
      (this.entrants().some(
        (e) => e !== entry && e.ghost <= 0 && towed(e.position.along, e.position.offset),
      ) ||
        this.traffic.list.some(
          (v) => (v.kind === "bus" || v.kind === "truck") && towed(v.along, v.offset),
        ));
    const step = dt / SLIPSTREAM.rise;
    entry.charge = behind ? Math.min(1, entry.charge + step) : Math.max(0, entry.charge - 2 * step);
    if (entry.charge <= 0 || speed >= RACER.topSpeedKmh / 3.6) return;
    const nose = rotateVec(state.rotation, FORWARD);
    const push = RACER.mass * SLIPSTREAM.push * entry.charge * dt;
    entry.racer.impulse(nose.x * push, nose.z * push);
  }

  /** After the physics step: whatever ran into something is pushed apart, in plan view. */
  solve(): void {
    this.contacts = [];
    const cars = this.entrants()
      .filter((entry) => entry.ghost <= 0)
      .map((entry) => ({ entry, box: entry.racer.box(), hit: false }));
    const traffic = this.traffic.list.map((vehicle) => ({
      vehicle,
      box: this.trafficBox(vehicle),
      start: { x: 0, z: 0 },
      hit: false,
    }));
    for (const item of traffic) item.start = { x: item.box.x, z: item.box.z };
    for (const [i, a] of cars.entries()) {
      for (const b of [...cars.slice(i + 1), ...traffic]) {
        const closing = collide(a.box, b.box);
        if (closing === undefined) continue;
        a.hit = true;
        b.hit = true;
        if (closing < LOUD) continue;
        this.contacts.push({
          x: (a.box.x + b.box.x) / 2,
          z: (a.box.z + b.box.z) / 2,
          speed: closing,
          player: a.entry === this.player,
        });
        a.entry.racer.knock();
        if ("entry" in b) b.entry.racer.knock();
      }
    }
    for (const { entry, box, hit } of cars) {
      if (!hit) continue;
      entry.racer.shove(box);
      entry.racer.keepInside(entry.position.index);
    }
    for (const { vehicle, box, start, hit } of traffic)
      if (hit) this.traffic.knock(vehicle, box.x - start.x, box.z - start.z, box.vx, box.vz, box.w);
    this.traffic.space();
  }

  private trafficBox(v: Vehicle): Box {
    const { x, z, fx, fz } = this.traffic.pose(v);
    const p = this.track.at(v.along);
    const r = rightOf(p.tx, p.tz);
    return {
      x,
      z,
      fx,
      fz,
      halfWidth: v.halfWidth,
      halfLength: v.halfLength,
      vx: p.tx * v.speed + r.x * v.push,
      vz: p.tz * v.speed + r.z * v.push,
      w: 0,
      mass: v.mass,
    };
  }

  /** The rules, once every car has moved. The player's car and lap are read by the caller. */
  rules(counting: boolean, dt: number): void {
    for (const rival of this.rivals) {
      rival.respawned = false;
      rival.state = rival.car.state();
      rival.position = this.track.locate(
        rival.state.position.x,
        rival.state.position.z,
        rival.position.index,
      );
      const { state, position } = rival;
      const speed = state.velocity.x * position.tx + state.velocity.z * position.tz;
      rival.lap.step(position, speed);
    }
    if (counting) return;
    this.tick++;
    const total = this.setup.laps * this.track.length;
    for (const entry of this.entrants()) {
      const lap = entry.lap.state();
      if (entry.progress.finished !== undefined) continue;
      entry.progress.update(lap, entry.position.along, this.tick);
      if (lap.lap > this.setup.laps) {
        entry.progress.finished = this.tick;
        entry.progress.distance = total;
      }
    }
    for (const rival of this.rivals) {
      this.watch(rival, dt);
      this.catchUp(rival, total, dt);
    }
    this.ghosts(dt);
    this.estimate(total);
    this.places = order(this.places);
  }

  /** Stuck, turned over, off the road or the wrong way round. */
  private watch(rival: Rival, dt: number): void {
    const { state, position } = rival;
    if (this.tick < rival.delay) return;
    rival.slow = state.speedKmh < STUCK.kmh ? rival.slow + dt : 0;
    if (state.speedKmh > 3 && uprightness(state.rotation) > 0.9 && inside(position, 0))
      rival.good = position.index;
    const nose = rotateVec(state.rotation, FORWARD);
    const backward = nose.x * position.tx + nose.z * position.tz < -0.3;
    rival.wrong = backward ? rival.wrong + dt : 0;
    if (
      rival.slow >= STUCK.seconds ||
      rival.wrong >= WRONG_SECONDS ||
      uprightness(state.rotation) < 0.5 ||
      state.position.y < -2 ||
      !inside(position, 0.3)
    )
      this.reset(rival);
    this.unblock(rival);
  }

  /** Rocking in one place never stays slow for long enough to count as stuck. */
  private unblock(rival: Rival): void {
    const { distance, finished } = rival.progress;
    if (finished !== undefined) return;
    if (distance >= rival.mark.distance + PROGRESS.metres)
      rival.mark = { distance, tick: this.tick };
    if (this.tick - rival.mark.tick < PROGRESS.seconds * HZ) return;
    const { along } = rival.position;
    let ahead: number = PROGRESS.step;
    for (const other of this.others(rival)) {
      const gap = wrap(other.along - along, this.track.length);
      if (other.speed < PROGRESS.slow && gap > -other.halfLength && gap < PROGRESS.within)
        ahead = Math.max(ahead, gap + other.halfLength + PROGRESS.clear);
    }
    this.reset(rival, along + ahead);
    rival.mark = { distance: rival.progress.distance, tick: this.tick };
  }

  private catchUp(rival: Rival, total: number, dt: number): void {
    const { distance } = rival.progress;
    const gap = distance - this.player.progress.distance;
    const share = Math.min(
      1,
      Math.max(0, Math.abs(gap) - CATCH_UP.from) / (CATCH_UP.full - CATCH_UP.from),
    );
    let target = gap > 0 ? 1 - CATCH_UP.ease * share : 1 + this.level.hurry * share;
    if (total - distance < CATCH_UP.off || this.player.progress.finished !== undefined) target = 1;
    const step = CATCH_UP.change * dt;
    rival.pace += Math.min(step, Math.max(-step, target - rival.pace));
  }

  /**
   * Put a car back on the road somewhere clear, touching nothing for a moment: behind where it
   * last drove cleanly, or at `onward` or further.
   */
  reset(entry: Entrant, onward?: number): void {
    const { track } = this;
    const others = this.others(entry);
    const clear = (along: number) =>
      others.every((other) => {
        const gap = wrap(other.along - along, track.length);
        if (gap > -RESET.behind && gap < RESET.ahead) return false;
        return gap > 0 || other.speed <= 0 || -gap / other.speed >= RESET.seconds;
      });
    let along = onward ?? track.alongAt(entry.good);
    const step = onward === undefined ? -RESET.back : PROGRESS.step;
    for (let i = 0; i < 60 && !clear(along); i++) along += step;
    const p = track.at(along);
    entry.car.respawn({
      position: { x: p.x, y: RESET.height, z: p.z },
      rotation: quatFromForward(p.tx, p.tz),
    });
    entry.racer.reset();
    if (onward === undefined) entry.lap.relocate();
    else entry.lap.jump(along);
    entry.state = entry.car.state();
    entry.position = track.locate(p.x, p.z);
    entry.good = entry.position.index;
    entry.ghost = RESET.ghost;
    entry.charge = 0;
    const rival = this.rivals.find((r) => r === entry);
    if (!rival) return;
    rival.driver.reset();
    rival.slow = 0;
    rival.wrong = 0;
    rival.respawned = true;
  }

  private ghosts(dt: number): void {
    const cars = this.entrants().map((entry) => ({ entry, box: entry.racer.box() }));
    const traffic = this.traffic.list.map((v) => this.trafficBox(v));
    const touching = (a: Box, b: Box) =>
      overlap(
        { ...a, halfLength: a.halfLength + PAIR.near, halfWidth: a.halfWidth + PAIR.near },
        b,
      ) !== undefined;
    // A ghost stays one for as long as it is inside something.
    for (const { entry, box } of cars) {
      if (entry.ghost <= 0) continue;
      entry.ghost -= dt;
      if (entry.ghost > 0) continue;
      const inside =
        traffic.some((other) => overlap(box, other)) ||
        cars.some((other) => other.entry !== entry && overlap(box, other.box));
      entry.ghost = inside ? dt : 0;
    }
    // Two slow cars that pin each other: the one behind gives way.
    for (const [i, { entry, box }] of cars.entries()) {
      const slow = (e: Entrant) => Math.abs(e.state.speedKmh) / 3.6 < PAIR.speed;
      const check = (
        key: string,
        other: Box,
        isSlow: boolean,
        ghosted: () => Entrant | undefined,
      ) => {
        const pinned = isSlow && slow(entry) && entry.ghost <= 0 && touching(box, other);
        const time = pinned ? (this.pairs.get(key) ?? 0) + dt : 0;
        this.pairs.set(key, time);
        if (time < PAIR.seconds) return;
        const gives = ghosted();
        if (gives) gives.ghost = dt * 2;
      };
      for (let j = i + 1; j < cars.length; j++) {
        const other = cars[j] as (typeof cars)[number];
        check(`${i}-${j}`, other.box, slow(other.entry) && other.entry.ghost <= 0, () => {
          const behind =
            entry.progress.distance < other.entry.progress.distance ? entry : other.entry;
          if (behind !== this.player) return behind;
          return behind === entry ? other.entry : entry;
        });
      }
      if (entry === this.player) continue;
      for (const [j, v] of this.traffic.list.entries())
        check(`${i}t${j}`, traffic[j] as Box, v.speed < PAIR.speed, () => entry);
    }
  }

  /** Long after the player is home, the rest get a time from how they were going. */
  private estimate(total: number): void {
    const home = this.player.progress.finished;
    if (home === undefined || this.tick - home < WAIT * HZ) return;
    for (const { progress } of this.rivals) {
      if (progress.finished !== undefined) continue;
      const each = Math.max(5 / HZ, progress.distance / this.tick);
      progress.finished = this.tick + Math.round((total - progress.distance) / each);
      progress.estimated = true;
    }
  }

  rivalStates(): RivalState[] {
    return this.rivals.map((r) => ({
      id: r.id,
      car: r.state,
      braking: r.input.throttle < 0 && r.state.speedKmh > 2,
      drifting: r.racer.drifting,
      hit: r.racer.hit,
      ghost: r.ghost > 0,
      respawned: r.respawned,
    }));
  }

  trafficStates(): TrafficState[] {
    return this.traffic.states();
  }

  standings(): Standing[] {
    return this.places.map((entry, i) => ({
      id: entry.id,
      place: i + 1,
      distance: entry.progress.distance,
      finished: entry.progress.finished === undefined ? undefined : entry.progress.finished / HZ,
      estimated: entry.progress.estimated,
    }));
  }

  /** Seconds to the car ahead (positive), or back to the one behind when leading (negative). */
  gap(): { id: RivalId; seconds: number } | undefined {
    const at = this.places.indexOf(this.player);
    const other = this.places[at === 0 ? 1 : at - 1] as Entrant;
    const seconds =
      at === 0
        ? other.progress.gapTo(this.player.progress, this.tick)
        : this.player.progress.gapTo(other.progress, this.tick);
    if (seconds === undefined || other.id === "player") return undefined;
    return { id: other.id, seconds: at === 0 ? -seconds : seconds };
  }

  /** The rival closing from just behind, within 12 m. */
  behind(): RivalId | undefined {
    let nearest: RivalId | undefined;
    let best = -12;
    for (const rival of this.rivals) {
      const gap = wrap(rival.position.along - this.player.position.along, this.track.length);
      if (gap < -HALF_LENGTH && gap > best) {
        best = gap;
        nearest = rival.id;
      }
    }
    return nearest;
  }

  /** Numbers for `RaceSim.hash`. */
  numbers(): number[] {
    return this.traffic.list.flatMap((v) => [v.along, v.offset, v.speed]);
  }

  /** The player's own scripted input, for tests and the dev build. */
  script(profile: keyof typeof PLAYERS): () => CarInput {
    const driver = new Driver(this.track, PLAYERS[profile], random(1));
    return () => {
      const input = driver.drive(
        this.player.state,
        this.player.position,
        this.others(this.player),
        1,
        1 / HZ,
      );
      // Standing on the grid is not being stuck.
      if (this.tick === 0) driver.reset();
      return input;
    };
  }
}

/** Within the walls, with `slack` metres to spare. */
function inside(position: TrackPosition, slack: number): boolean {
  return position.offset < position.right + slack && position.offset > -position.left - slack;
}
