import {
  type Car,
  type CarInput,
  type CarSpec,
  type CarState,
  type PhysicsWorld,
  rotateVec,
} from "@city-drive/core";
import { rightOf, type Track, type TrackPosition } from "../track/track";
import { type WallContact, wallContact } from "../track/walls";

const GRAVITY = 9.81;
const FORWARD = { x: 0, y: 0, z: 1 };

const DRIFT = {
  /** Metres per second. */
  startSpeed: 43 / 3.6,
  endSpeed: 29 / 3.6,
  startSteer: 0.2,
  endSteer: 0.15,
  /** sin of the slip angle a drift ends under (8 degrees). */
  endSlip: 0.139,
  /** sin of the slip aimed at with full steer, button held and let go. */
  heldSlip: 0.52,
  freeSlip: 0.36,
  /** How hard the slip is pulled toward its target, per second. */
  hold: 4,
  recover: 9,
  yawResponse: 14,
  /** Drive along the nose at full throttle to win back speed the slide lost, m/s^2. */
  push: 8,
};

const WALL = {
  /** How close a corner of the car counts as touching. */
  reach: 0.15,
  /** sin of 70 degrees: a car nosing in more squarely than this is left where it points. */
  maxSin: 0.94,
  turnRate: 10,
};

/** Downforce of 0.3 g at 200 km/h. */
const DOWNFORCE = (0.3 * GRAVITY) / (200 / 3.6) ** 2;
const AIR_DAMPING = 4;

/**
 * The drift and handling helpers around Street Royale's car. Register it after the car, so its
 * impulses go on top of what the tyres did in the same step.
 */
export class Racer {
  drifting = false;
  airborne = false;
  /** sin of the angle the nose points to the right of the direction of travel. */
  slip = 0;
  /** Speed (m/s) a wall took off the car in the last step. */
  hit = 0;
  private held = false;
  /** Speed (m/s) the drift began at: the push never takes the car past it. */
  private entrySpeed = 0;
  /** True while a corner of the car is against a wall. */
  touching = false;
  private input: CarInput = { throttle: 0, steer: 0, handbrake: false };
  private lastDirection: { x: number; z: number } | undefined;
  private position: TrackPosition | undefined;

  constructor(
    private readonly physics: PhysicsWorld,
    private readonly car: Car,
    private readonly track: Track,
  ) {
    physics.register(this);
  }

  get spec(): CarSpec {
    return this.car.spec;
  }

  reset(): void {
    this.drifting = false;
    this.airborne = false;
    this.slip = 0;
    this.hit = 0;
    this.held = false;
    this.touching = false;
    this.lastDirection = undefined;
    this.position = undefined;
  }

  /** What the driver asks for this step, with where the car is on the road. */
  applyInput(input: CarInput, state: CarState, position: TrackPosition): void {
    this.input = input;
    this.position = position;
    this.held = input.handbrake;
    const speed = Math.sqrt(state.velocity.x ** 2 + state.velocity.z ** 2);
    if (
      !this.drifting &&
      this.held &&
      speed > DRIFT.startSpeed &&
      state.speedKmh > 0 &&
      Math.abs(input.steer) > DRIFT.startSteer
    ) {
      this.drifting = true;
      this.entrySpeed = speed;
    }
    this.airborne = state.wheelContacts.every((c) => !c);
    this.car.applyInput({
      throttle: input.throttle,
      steer: this.airborne ? 0 : input.steer,
      handbrake: this.drifting || input.handbrake,
    });
  }

  rebind(): void {}

  preStep(dt: number): void {
    const body = this.physics.world.getRigidBody(this.car.bodyHandle);
    const v = body.linvel();
    const q = body.rotation();
    const nose = rotateVec(q, FORWARD);
    const noseLength = Math.sqrt(nose.x * nose.x + nose.z * nose.z) || 1;
    const fx = nose.x / noseLength;
    const fz = nose.z / noseLength;
    const speed = Math.sqrt(v.x * v.x + v.z * v.z);
    const mass = this.car.spec.mass;

    let turnRate = 0;
    this.slip = 0;
    if (speed > 2) {
      const dx = v.x / speed;
      const dz = v.z / speed;
      const r = rightOf(fx, fz);
      // Reversing is not a slide.
      if (dx * fx + dz * fz > 0) this.slip = -(dx * r.x + dz * r.z);
      // Positive turns left, like the body's angular velocity about y.
      if (this.lastDirection)
        turnRate = (this.lastDirection.z * dx - this.lastDirection.x * dz) / dt;
      this.lastDirection = { x: dx, z: dz };
    } else this.lastDirection = undefined;

    body.applyImpulse({ x: 0, y: -mass * DOWNFORCE * speed * speed * dt, z: 0 }, true);

    if (this.airborne) {
      const w = body.angvel();
      const keep = 1 - AIR_DAMPING * dt;
      body.setAngvel({ x: w.x * keep, y: w.y, z: w.z * keep }, true);
    } else if (this.drifting) this.holdDrift(dt, speed, turnRate, fx, fz);
    this.collide(dt, fx, fz);
  }

  private holdDrift(dt: number, speed: number, turnRate: number, fx: number, fz: number): void {
    const body = this.physics.world.getRigidBody(this.car.bodyHandle);
    const { steer, throttle } = this.input;
    const steering = Math.abs(steer) >= DRIFT.endSteer;
    if (speed < DRIFT.endSpeed || (!steering && Math.abs(this.slip) < DRIFT.endSlip)) {
      this.drifting = false;
      return;
    }
    const target = steering ? steer * (this.held ? DRIFT.heldSlip : DRIFT.freeSlip) : 0;
    const gain = steering ? DRIFT.hold : DRIFT.recover;
    const wanted = turnRate - gain * (target - this.slip);
    const w = body.angvel();
    const blend = Math.min(1, DRIFT.yawResponse * dt);
    body.setAngvel({ x: w.x, y: w.y + (wanted - w.y) * blend, z: w.z }, true);
    // Speed a wall took is gone for good.
    if (this.touching) this.entrySpeed = Math.min(this.entrySpeed, speed);
    else if (throttle > 0 && speed < this.entrySpeed) {
      const gain = Math.min(DRIFT.push * throttle * dt, this.entrySpeed - speed);
      const push = this.car.spec.mass * gain;
      body.applyImpulse({ x: fx * push, y: 0, z: fz * push }, true);
    }
  }

  /** Stop the car at the walls, and turn a glancing nose along them. */
  private collide(dt: number, fx: number, fz: number): void {
    this.hit = 0;
    this.touching = false;
    const p = this.position;
    if (!p) return;
    const body = this.physics.world.getRigidBody(this.car.bodyHandle);
    const h = this.car.spec.chassisHalfExtents;
    const at = body.translation();
    const linear = body.linvel();
    const r = rightOf(fx, fz);
    let worst: WallContact | undefined;
    for (const across of [-h.x, h.x]) {
      for (const along of [-h.z, h.z]) {
        const corner = {
          x: at.x + r.x * across + fx * along,
          z: at.z + r.z * across + fz * along,
        };
        const contact = wallContact(this.track, corner, linear, dt, p.index);
        if (!worst || contact.next > worst.next) worst = contact;
      }
    }
    if (!worst || worst.next < -WALL.reach) return;
    this.touching = true;
    const { nx, nz, depth, next } = worst;
    const into = linear.x * nx + linear.z * nz;
    if (next > 0 && into > 0) {
      this.hit = into;
      body.setLinvel({ x: linear.x - into * nx, y: linear.y, z: linear.z - into * nz }, true);
    }
    if (depth > 0)
      body.setTranslation({ x: at.x - nx * depth, y: at.y, z: at.z - nz * depth }, true);

    const side = fx * p.tx + fz * p.tz < 0 ? -1 : 1;
    // Along the wall, the way the car is already facing.
    let tx = -nz;
    let tz = nx;
    if (tx * p.tx * side + tz * p.tz * side < 0) {
      tx = -tx;
      tz = -tz;
    }
    const sin = fz * tx - fx * tz;
    if (Math.abs(sin) > WALL.maxSin || fx * tx + fz * tz < 0) return;
    const w = body.angvel();
    // Only ever turn the nose away from the wall, so the driver can still steer off it.
    if (fx * nx + fz * nz > 0) body.setAngvel({ x: w.x, y: sin * WALL.turnRate, z: w.z }, true);
  }
}
