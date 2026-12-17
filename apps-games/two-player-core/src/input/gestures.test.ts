import { describe, expect, it } from "vitest";
import {
  classifySwipe,
  createDragAim,
  createJoystick,
  createSwipeDetector,
  createTapMash,
  tapSink,
} from "./gestures";

describe("virtual joystick", () => {
  it("is idle until a finger lands, then tilts by drag distance", () => {
    const stick = createJoystick({ radius: 50, deadzone: 0 });
    expect(stick.value().active).toBe(false);
    stick.down(1, { x: 100, y: 100 }, 0);
    expect(stick.origin()).toEqual({ x: 100, y: 100 });
    expect(stick.value()).toMatchObject({ active: true, x: 0, y: 0, magnitude: 0 });
    stick.move(1, { x: 125, y: 100 }, 10);
    expect(stick.value().x).toBeCloseTo(0.5);
    expect(stick.value().y).toBeCloseTo(0);
    stick.move(1, { x: 100, y: 300 }, 20);
    expect(stick.value().magnitude).toBe(1);
    expect(stick.value().y).toBeCloseTo(1);
    expect(stick.value().angle).toBeCloseTo(Math.PI / 2);
  });

  it("ignores the dead zone and rescales the rest", () => {
    const stick = createJoystick({ radius: 100, deadzone: 0.2 });
    stick.down(1, { x: 0, y: 0 }, 0);
    stick.move(1, { x: 15, y: 0 }, 1);
    expect(stick.value().magnitude).toBe(0);
    stick.move(1, { x: 60, y: 0 }, 2);
    expect(stick.value().magnitude).toBeCloseTo(0.5);
  });

  it("follows only the first finger and lets go on up or cancel", () => {
    const stick = createJoystick({ radius: 50 });
    stick.down(1, { x: 0, y: 0 }, 0);
    stick.down(2, { x: 500, y: 500 }, 0);
    expect(stick.pointerId()).toBe(1);
    stick.move(2, { x: 0, y: 40 }, 1);
    expect(stick.value().y).toBe(0);
    stick.up(2, { x: 0, y: 0 }, 2);
    expect(stick.pointerId()).toBe(1);
    stick.up(1, { x: 0, y: 0 }, 3);
    expect(stick.value().active).toBe(false);
    stick.down(3, { x: 0, y: 0 }, 4);
    stick.cancel(3);
    expect(stick.pointerId()).toBeNull();
  });

  it("rejects a bad radius", () => {
    expect(() => createJoystick({ radius: 0 })).toThrow("radius");
  });
});

describe("drag-aim", () => {
  it("launches opposite the pull with power by pull length", () => {
    const aim = createDragAim({ maxPull: 100 });
    aim.down(1, { x: 200, y: 400 }, 0);
    aim.move(1, { x: 200, y: 450 }, 5); // pulled 50 px down
    const value = aim.value();
    expect(value.active).toBe(true);
    expect(value.pull).toEqual({ x: 0, y: 50 });
    expect(value.direction.x).toBeCloseTo(0);
    expect(value.direction.y).toBeCloseTo(-1); // fires up the screen
    expect(value.power).toBeCloseTo(0.5);
    expect(value.angle).toBeCloseTo(-Math.PI / 2);
    aim.up(1, { x: 200, y: 450 }, 10);
    const shot = aim.takeShot();
    expect(shot?.power).toBeCloseTo(0.5);
    expect(aim.takeShot()).toBeNull();
    expect(aim.value().active).toBe(false);
  });

  it("caps power at full pull and cancels a tiny pull", () => {
    const aim = createDragAim({ maxPull: 80, minPower: 0.1 });
    aim.down(1, { x: 0, y: 0 }, 0);
    aim.up(1, { x: 300, y: 0 }, 1);
    expect(aim.takeShot()).toMatchObject({ power: 1 });
    aim.down(2, { x: 0, y: 0 }, 2);
    aim.up(2, { x: 4, y: 0 }, 3);
    expect(aim.takeShot()).toBeNull();
  });

  it("drops the shot when the touch is cancelled and has no aim before a pull", () => {
    const aim = createDragAim({ maxPull: 80 });
    aim.down(1, { x: 5, y: 5 }, 0);
    expect(aim.value()).toMatchObject({ active: true, power: 0 });
    aim.move(1, { x: 5, y: 60 }, 1);
    aim.cancel(1);
    aim.up(1, { x: 5, y: 60 }, 2);
    expect(aim.takeShot()).toBeNull();
  });

  it("rejects a bad pull length", () => {
    expect(() => createDragAim({ maxPull: 0 })).toThrow("maxPull");
  });
});

describe("swipe detector", () => {
  const origin = { x: 100, y: 100 };

  it("names the dominant direction of a quick, long enough drag", () => {
    expect(classifySwipe(origin, { x: 200, y: 110 }, 150)?.direction).toBe("right");
    expect(classifySwipe(origin, { x: 0, y: 90 }, 150)?.direction).toBe("left");
    expect(classifySwipe(origin, { x: 110, y: 20 }, 150)?.direction).toBe("up");
    expect(classifySwipe(origin, { x: 90, y: 260 }, 150)?.direction).toBe("down");
  });

  it("measures distance, duration and velocity", () => {
    const swipe = classifySwipe(origin, { x: 200, y: 100 }, 100);
    expect(swipe).toMatchObject({ distance: 100, durationMs: 100, velocity: 1, angle: 0 });
  });

  it("rejects short and slow drags", () => {
    expect(classifySwipe(origin, { x: 110, y: 100 }, 100)).toBeNull();
    expect(classifySwipe(origin, { x: 300, y: 100 }, 900)).toBeNull();
    expect(classifySwipe(origin, { x: 120, y: 100 }, 100, { minDistance: 10 })).not.toBeNull();
    expect(classifySwipe(origin, { x: 300, y: 100 }, 900, { maxDurationMs: 1000 })).not.toBeNull();
  });

  it("completes a swipe from down and up events and reports it once", () => {
    const detector = createSwipeDetector();
    detector.down(1, origin, 1000);
    detector.move(1, { x: 150, y: 100 }, 1050);
    detector.up(1, { x: 220, y: 100 }, 1120);
    expect(detector.takeSwipe()?.direction).toBe("right");
    expect(detector.takeSwipe()).toBeNull();
    detector.down(2, origin, 2000);
    detector.cancel(2);
    detector.up(2, { x: 300, y: 100 }, 2050);
    expect(detector.takeSwipe()).toBeNull();
  });
});

describe("tap-mash counter", () => {
  it("counts taps and measures the rate over a sliding time frame", () => {
    const mash = createTapMash(1000);
    for (const time of [0, 100, 200, 300, 400]) mash.tap(time);
    expect(mash.count()).toBe(5);
    expect(mash.rate(500)).toBe(5);
    expect(mash.rate(1250)).toBe(2);
    expect(mash.rate(5000)).toBe(0);
    expect(mash.count()).toBe(5);
    mash.reset();
    expect(mash.count()).toBe(0);
  });

  it("counts every finger-down through the sink", () => {
    const mash = createTapMash();
    const sink = tapSink(mash);
    sink.down(1, { x: 0, y: 0 }, 10);
    sink.move(1, { x: 0, y: 0 }, 11);
    sink.up(1, { x: 0, y: 0 }, 12);
    sink.cancel(1);
    sink.down(2, { x: 0, y: 0 }, 20);
    expect(mash.count()).toBe(2);
  });

  it("rejects a bad time span", () => {
    expect(() => createTapMash(0)).toThrow("windowMs");
  });
});
