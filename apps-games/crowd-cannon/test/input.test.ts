import {
  AIM_MAX,
  CANNON_MAX_X,
  CANNON_MIN_X,
  createBattle,
  EMPTY_LOADOUT,
  FIXED_ONE,
  levelOf,
} from "@web-games/crowd-cannon-core";
import { describe, expect, it } from "vitest";
import { fitArena } from "../src/arena/layout";
import {
  aimFromArenaX,
  aimOfCannon,
  arenaXFromPointer,
  HumanInput,
  KEY_AIM_STEP,
  keyAction,
  SAMPLE_TICKS,
} from "../src/game/input";

const battle = () => createBattle(levelOf(1), EMPTY_LOADOUT, 1);

describe("aim mapping", () => {
  it("maps the cannon's travel to the whole 0..1023 aim range", () => {
    expect(aimFromArenaX(CANNON_MIN_X)).toBe(0);
    expect(aimFromArenaX(CANNON_MAX_X)).toBe(AIM_MAX);
    expect(aimFromArenaX((CANNON_MIN_X + CANNON_MAX_X) / 2)).toBeGreaterThan(AIM_MAX / 2 - 2);
    expect(aimFromArenaX((CANNON_MIN_X + CANNON_MAX_X) / 2)).toBeLessThan(AIM_MAX / 2 + 2);
  });

  it("clamps pointers outside the arena", () => {
    expect(aimFromArenaX(-500)).toBe(0);
    expect(aimFromArenaX(5000)).toBe(AIM_MAX);
  });

  it("round-trips a Q8 cannon position", () => {
    const aim = aimOfCannon(700 * FIXED_ONE);
    expect(aimFromArenaX(700)).toBe(aim);
  });

  it("converts a pointer through the letterboxed arena", () => {
    const rect = { left: 100, top: 0, width: 1000, height: 800 };
    const layout = fitArena(rect.width, rect.height);
    // The arena centre is the pointer at the middle of the host.
    expect(arenaXFromPointer(rect.left + rect.width / 2, rect)).toBeCloseTo(500, 3);
    // A pointer on the left bar maps outside the arena, and then clamps in the aim.
    expect(arenaXFromPointer(rect.left + layout.offsetX - 40, rect)).toBeLessThan(0);
    expect(aimFromArenaX(arenaXFromPointer(rect.left, rect))).toBe(0);
  });
});

describe("keys", () => {
  it("maps the documented keys", () => {
    expect(keyAction("ArrowLeft")).toBe("left");
    expect(keyAction("a")).toBe("left");
    expect(keyAction("ArrowRight")).toBe("right");
    expect(keyAction("d")).toBe("right");
    expect(keyAction(" ")).toBe("champion");
    expect(keyAction("Enter")).toBe("champion");
    expect(keyAction("s")).toBe("swap");
    expect(keyAction("Escape")).toBe("pause");
    expect(keyAction("x")).toBeNull();
  });
});

describe("HumanInput", () => {
  it("samples every third tick and holds the aim in between", () => {
    const b = battle();
    const input = new HumanInput();
    input.setAim(900);
    b.tick = 0;
    expect(input.read(b).aimX).toBe(900);
    input.setAim(100);
    for (let t = 1; t < SAMPLE_TICKS; t += 1) {
      b.tick = t;
      expect(input.read(b).aimX).toBe(900);
    }
    b.tick = SAMPLE_TICKS;
    expect(input.read(b).aimX).toBe(100);
  });

  it("latches a champion tap until the next sample and fires it once", () => {
    const b = battle();
    const input = new HumanInput();
    b.tick = 1;
    input.tapChampion();
    expect(input.read(b).fireChampion).toBe(false);
    b.tick = 3;
    expect(input.read(b).fireChampion).toBe(true);
    b.tick = 6;
    expect(input.read(b).fireChampion).toBe(false);
  });

  it("a held arrow key walks the aim at the cannon's top speed", () => {
    const b = battle();
    const input = new HumanInput();
    b.tick = 0;
    const start = input.read(b).aimX;
    input.key("left", true);
    b.tick = 3;
    expect(input.read(b).aimX).toBe(start - KEY_AIM_STEP);
    input.key("left", false);
    input.key("right", true);
    b.tick = 6;
    expect(input.read(b).aimX).toBe(start);
    expect(input.moved).toBe(true);
  });

  it("both arrows held cancel out", () => {
    const b = battle();
    const input = new HumanInput();
    b.tick = 0;
    const start = input.read(b).aimX;
    input.key("left", true);
    input.key("right", true);
    b.tick = 3;
    expect(input.read(b).aimX).toBe(start);
  });

  it("a pointer press sets the aim", () => {
    const input = new HumanInput();
    const rect = { left: 0, top: 0, width: 360, height: 640 };
    input.pointerTo(0, rect);
    const b = battle();
    b.tick = 0;
    expect(input.read(b).aimX).toBe(0);
    input.pointerTo(360, rect);
    b.tick = 3;
    expect(input.read(b).aimX).toBe(AIM_MAX);
  });
});
