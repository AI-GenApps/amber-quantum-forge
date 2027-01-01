import { RIVALS, type RivalId, TRAFFIC_KINDS, type TrafficKind } from "@city-racer/core";
import {
  AMBER,
  CHROME,
  DARK,
  GLASS,
  gloss,
  HEAD,
  matte,
  PAINT,
  REVERSE,
  type Shape,
  shell,
  TAIL,
} from "./carShapes";
import { Builder } from "./geometry";
import { type Rgb, rgb } from "./palette";
import { block, end, type Finish, PART, prism, sides } from "./skin";
import { roughWheel } from "./wheels";

interface WheelPlace {
  x: number;
  z: number;
  radius: number;
}

export interface Model {
  /** Body without wheels, heights above the road. */
  near: Builder;
  /** Body with simple wheels, for distance and for parked vehicles. */
  far: Builder;
  wheels: readonly WheelPlace[];
  length: number;
  width: number;
}

const axles = (x: number, front: number, rear: number, radius: number): WheelPlace[] => [
  { x, z: front, radius },
  { x: -x, z: front, radius },
  { x, z: rear, radius },
  { x: -x, z: rear, radius },
];

/** Lamps across the front: two white, amber at the corners. */
function nose(b: Builder, z: number, w: number, y: number): void {
  for (const s of [-1, 1]) {
    end(b, z, 1, s * w * 0.5, s * w * 0.86, y - 0.08, y + 0.06, HEAD);
    end(b, z, 1, s * w * 0.88, s * w, y - 0.08, y + 0.02, AMBER);
  }
  end(b, z, 1, -w * 0.42, w * 0.42, y - 0.17, y, DARK);
}

function rump(b: Builder, z: number, w: number, y: number): void {
  for (const s of [-1, 1]) {
    end(b, z, -1, s * w * 0.55, s * w * 0.9, y - 0.09, y + 0.08, TAIL);
    end(b, z, -1, s * w * 0.91, s * w * 1.02, y - 0.09, y + 0.08, AMBER);
    end(b, z, -1, s * w * 0.3, s * w * 0.46, y - 0.08, y, REVERSE);
  }
  end(b, z, -1, -w * 1.02, w * 1.02, y - 0.36, y - 0.22, DARK);
}

function model(
  body: (b: Builder, far: boolean) => void,
  wheels: readonly WheelPlace[],
  length: number,
  width: number,
): Model {
  const near = new Builder();
  body(near, false);
  const far = new Builder();
  body(far, true);
  for (const w of wheels) roughWheel(far, [w.x, w.radius, w.z], w.radius, 0.24, w.x > 0 ? 1 : -1);
  return { near, far, wheels, length, width };
}

const SALOON: Shape = {
  body: [
    [-2.3, 0.78, 0.5, 0.84, 0.88],
    [-2.1, 0.88, 0.36, 0.91, 0.95],
    [-1.2, 0.9, 0.34, 0.93, 0.97],
    [0, 0.9, 0.3, 0.9, 0.95],
    [1.2, 0.9, 0.34, 0.86, 0.9],
    [2.0, 0.86, 0.36, 0.74, 0.78],
    [2.3, 0.68, 0.46, 0.65, 0.67],
  ],
  cabin: [
    [-1.6, 0.96, 0.74],
    [-0.95, 1.4, 0.69],
    [-0.2, 1.45, 0.69],
    [0.45, 1.42, 0.69],
    [1.15, 0.92, 0.76],
  ],
  roof: [-0.95, 0.45],
  pillars: [-0.22],
  arches: [
    [1.42, 0.41, 0.76],
    [-1.4, 0.41, 0.76],
  ],
};

const SALOON_AXLES = [1.42, -1.4] as const;

/** For the near model: arches 5 cm round the tyre and a sill that stays level between them. */
const SALOON_NEAR: Shape = {
  ...SALOON,
  body: [
    [-2.3, 0.78, 0.5, 0.84, 0.88],
    [-2.1, 0.88, 0.36, 0.91, 0.95],
    [-1.2, 0.9, 0.32, 0.93, 0.97],
    [0, 0.9, 0.32, 0.9, 0.95],
    [1.2, 0.9, 0.32, 0.86, 0.9],
    [2.0, 0.86, 0.36, 0.74, 0.78],
    [2.3, 0.68, 0.46, 0.65, 0.67],
  ],
  arches: SALOON_AXLES.map((z) => [z, 0.38, 0.73] as const),
  hub: 0.33,
};

function saloon(taxi: boolean): Model {
  return model(
    (b, far) => {
      shell(b, far ? SALOON : SALOON_NEAR, far ? 8 : 9, { coarse: far, roundArches: !far });
      nose(b, 2.31, 0.66, 0.62);
      rump(b, -2.31, 0.74, 0.78);
      if (!taxi) return;
      // A lit box on the roof and a chequer band along the sides.
      block(b, 0, 1.55, -0.2, 0.36, 0.1, 0.14, [rgb("#FFE9B0"), PART.glow]);
      const count = far ? 4 : 14;
      for (let i = 0; i < count; i++) {
        const z = -0.7 + (i * 1.4) / count;
        const y = i % 2 === 0 ? 0.66 : 0.75;
        sides(b, 0.912, z, z + 1.4 / count, y, y + 0.09, DARK);
      }
    },
    axles(0.74, ...SALOON_AXLES, 0.33),
    4.6,
    1.8,
  );
}

const glassSides = (b: Builder, x: number, z0: number, z1: number, y0: number, y1: number) =>
  sides(b, x, z0, z1, y0, y1, GLASS);

function van(): Model {
  return model(
    (b, far) => {
      prism(
        b,
        [
          [-2.6, 0.42],
          [2.35, 0.42],
          [2.6, 0.7],
          [2.6, 1.14],
          [2.1, 1.36],
          [1.58, 2.14],
          [1.2, 2.2],
          [-2.52, 2.2],
          [-2.6, 2.08],
        ],
        1.0,
        far ? 0.04 : 0.09,
        PAINT,
      );
      b.face(
        [-0.88, 1.4, 2.105],
        [0.88, 1.4, 2.105],
        [0.85, 2.08, 1.65],
        [-0.85, 2.08, 1.65],
        GLASS[0],
        [0, 0.5, 1],
        GLASS[1],
      );
      glassSides(b, 1.005, 0.78, 1.58, 1.42, 1.96);
      if (!far) {
        sides(b, 1.006, 0.66, 0.69, 0.55, 2.05, DARK);
        sides(b, 1.006, -0.72, -0.69, 0.55, 2.05, DARK);
        sides(b, 1.006, -1.9, 0.66, 1.32, 1.35, DARK);
        end(b, -2.615, -1, -0.015, 0.015, 0.6, 2.05, DARK);
        end(b, -2.615, -1, -0.8, 0.8, 1.45, 1.95, GLASS);
      }
      sides(b, 1.008, -2.4, 2.45, 0.42, 0.62, DARK);
      nose(b, 2.615, 0.86, 0.95);
      rump(b, -2.615, 0.9, 0.85);
    },
    axles(0.86, 1.72, -1.7, 0.37),
    5.2,
    2.0,
  );
}

function truck(): Model {
  const wheels = [...axles(0.98, 2.5, -2.4, 0.46), ...axles(0.98, -1.35, -1.35, 0.46).slice(0, 2)];
  return model(
    (b, far) => {
      block(b, 0, 0.72, -0.2, 0.62, 0.16, 3.1, DARK);
      prism(
        b,
        [
          [1.45, 0.6],
          [3.2, 0.6],
          [3.4, 0.9],
          [3.4, 1.62],
          [3.06, 2.5],
          [1.45, 2.5],
        ],
        1.12,
        far ? 0.04 : 0.1,
        PAINT,
      );
      prism(
        b,
        [
          [-3.4, 0.95],
          [1.25, 0.95],
          [1.25, 2.9],
          [-3.4, 2.9],
        ],
        1.15,
        0.04,
        PAINT,
      );
      b.face(
        [-0.98, 1.72, 3.375],
        [0.98, 1.72, 3.375],
        [0.98, 2.35, 3.13],
        [-0.98, 2.35, 3.13],
        GLASS[0],
        [0, 0.4, 1],
        GLASS[1],
      );
      glassSides(b, 1.125, 2.15, 2.92, 1.7, 2.3);
      // Ribs on the box.
      const ribs = far ? 3 : 9;
      for (let i = 0; i <= ribs; i++) {
        const z = -3.3 + (i * 4.4) / ribs;
        sides(b, 1.16, z, z + 0.08, 1.02, 2.82, gloss(rgb("#CFC6B4")));
      }
      sides(b, 1.161, -3.4, 1.25, 0.95, 1.08, DARK);
      end(b, -3.415, -1, -0.02, 0.02, 1.05, 2.82, DARK);
      nose(b, 3.415, 0.98, 1.02);
      rump(b, -3.415, 1.02, 1.08);
    },
    wheels,
    6.8,
    2.3,
  );
}

function bus(): Model {
  const cream = gloss(rgb("#EDE0C4"));
  return model(
    (b, far) => {
      prism(
        b,
        [
          [-5.25, 0.4],
          [5.12, 0.4],
          [5.25, 0.7],
          [5.25, 1.5],
          [-5.25, 1.5],
        ],
        1.25,
        far ? 0.03 : 0.08,
        PAINT,
      );
      prism(
        b,
        [
          [-5.25, 1.5],
          [5.25, 1.5],
          [5.25, 2.62],
          [5.02, 3.04],
          [4.7, 3.1],
          [-5.05, 3.1],
          [-5.25, 2.9],
        ],
        1.25,
        far ? 0.03 : 0.12,
        cream,
      );
      // A long band of lit windows.
      const inside: Finish = [rgb("#B88A55"), PART.glow];
      sides(b, 1.256, -4.9, 4.4, 1.62, 2.48, inside);
      const posts = far ? 4 : 10;
      for (let i = 0; i <= posts; i++) {
        const z = -4.9 + (i * 9.3) / posts;
        sides(b, 1.262, z - 0.06, z + 0.06, 1.6, 2.5, DARK);
      }
      sides(b, 1.26, -4.92, 4.42, 2.48, 2.56, DARK);
      sides(b, 1.26, 4.5, 5.05, 0.55, 2.5, GLASS);
      end(b, 5.265, 1, -1.08, 1.08, 1.35, 2.62, GLASS);
      end(b, -5.265, -1, -0.95, 0.95, 1.75, 2.55, GLASS);
      if (!far) {
        block(b, 0, 3.18, -1, 0.85, 0.09, 1.9, matte(rgb("#BDB3A0")));
        sides(b, 1.258, -5.2, 5.1, 1.46, 1.54, DARK);
      }
      nose(b, 5.265, 1.08, 0.85);
      rump(b, -5.265, 1.1, 1.0);
    },
    axles(1.1, 3.6, -3.2, 0.5),
    10.5,
    2.5,
  );
}

export function trafficModels(): Record<TrafficKind, Model> {
  const make: Record<TrafficKind, () => Model> = {
    taxi: () => saloon(true),
    saloon: () => saloon(false),
    van,
    truck,
    bus,
  };
  return Object.fromEntries(TRAFFIC_KINDS.map((k) => [k, make[k]()])) as Record<TrafficKind, Model>;
}

const colors = (list: readonly string[]): readonly Rgb[] => list.map(rgb);

export const TRAFFIC_PAINT: Record<TrafficKind, readonly Rgb[]> = {
  taxi: colors(["#E9A820"]),
  saloon: colors(["#5F6B7A", "#BFC3C9", "#1F4D3A", "#6E2233"]),
  van: colors(["#E9E4DA", "#C9A978", "#3F6A9A"]),
  truck: colors(["#E6D6B8", "#A6532F", "#2E7578"]),
  bus: colors(["#2F5C8F"]),
};

export const RIVAL_PAINT: Record<RivalId, Rgb> = {
  vesper: rgb("#0FA3A0"),
  juno: rgb("#6B3FE0"),
  marlow: rgb("#A8D42A"),
};

/** Low and long-tailed, with the rear wheels half covered. */
const VESPER: Shape = {
  body: [
    [-2.22, 0.74, 0.55, 0.86, 0.9],
    [-1.95, 0.89, 0.42, 0.93, 0.97],
    [-1.2, 0.95, 0.34, 0.97, 1.01],
    [-0.3, 0.92, 0.3, 0.88, 0.93],
    [0.6, 0.9, 0.3, 0.84, 0.88],
    [1.35, 0.93, 0.34, 0.83, 0.84],
    [1.9, 0.82, 0.34, 0.66, 0.68],
    [2.14, 0.6, 0.42, 0.54, 0.56],
  ],
  cabin: [
    [-2.0, 0.96, 0.5],
    [-1.3, 1.13, 0.6],
    [-0.45, 1.27, 0.64],
    [0.1, 1.27, 0.64],
    [0.55, 1.15, 0.67],
    [1.08, 0.85, 0.7],
  ],
  roof: [-1.2, 0.2],
  pillars: [-0.75],
  arches: [
    [1.3, 0.43, 0.78],
    [-1.2, 0.43, 0.6],
  ],
};

/** A short open two-seater. */
const JUNO: Shape = {
  body: [
    [-1.95, 0.84, 0.5, 0.9, 0.94],
    [-1.7, 0.93, 0.4, 0.98, 1.01],
    [-1.1, 0.96, 0.35, 0.95, 0.99],
    [-0.35, 0.89, 0.32, 0.78, 0.82],
    [0.4, 0.88, 0.32, 0.8, 0.87],
    [1.3, 0.93, 0.36, 0.86, 0.88],
    [1.8, 0.84, 0.36, 0.72, 0.74],
    [2.08, 0.6, 0.44, 0.6, 0.62],
  ],
  roof: [0, 0],
  pillars: [],
  arches: [
    [1.3, 0.43, 0.8],
    [-1.2, 0.43, 0.8],
  ],
};

/** An upright boxy hatchback with wide arches. */
const MARLOW: Shape = {
  body: [
    [-2.08, 0.86, 0.46, 0.96, 0.99],
    [-1.85, 0.93, 0.4, 1.0, 1.03],
    [-1.2, 0.97, 0.34, 0.99, 1.01],
    [0, 0.92, 0.32, 0.94, 0.98],
    [1.25, 0.97, 0.35, 0.95, 0.97],
    [1.8, 0.9, 0.36, 0.84, 0.86],
    [2.1, 0.77, 0.45, 0.73, 0.75],
  ],
  cabin: [
    [-2.04, 1.0, 0.82],
    [-1.9, 1.48, 0.77],
    [-1.2, 1.55, 0.76],
    [0.15, 1.54, 0.76],
    [0.5, 1.47, 0.76],
    [1.05, 0.97, 0.8],
  ],
  roof: [-1.9, 0.4],
  pillars: [-0.5, -1.75],
  arches: [
    [1.3, 0.45, 0.82],
    [-1.2, 0.45, 0.82],
  ],
};

function vesper(b: Builder, far: boolean): void {
  shell(b, VESPER, far ? 9 : 31, { coarse: far, top: () => gloss(rgb("#121018")) });
  nose(b, 2.15, 0.56, 0.52);
  // One thin line across the tail, turned up at the ends.
  end(b, -2.235, -1, -0.66, 0.66, 0.76, 0.81, TAIL);
  for (const s of [-1, 1]) end(b, -2.235, -1, s * 0.66, s * 0.72, 0.76, 0.89, TAIL);
  end(b, -2.235, -1, -0.5, 0.5, 0.55, 0.66, DARK);
  if (!far) for (const s of [-1, 1]) end(b, -2.24, -1, s * 0.28, s * 0.4, 0.57, 0.64, CHROME);
}

function juno(b: Builder, far: boolean): void {
  const white = gloss(rgb("#F1ECE2"));
  shell(b, JUNO, far ? 9 : 31, { coarse: far, paint: (z) => (z > 1.35 ? white : PAINT) });
  // Windscreen, seats with their hoop, and a big flat wing.
  b.face(
    [-0.74, 0.86, 0.58],
    [0.74, 0.86, 0.58],
    [0.64, 1.18, 0.24],
    [-0.64, 1.18, 0.24],
    GLASS[0],
    [0, 0.6, 1],
    GLASS[1],
  );
  b.face(
    [-0.74, 0.86, 0.57],
    [0.74, 0.86, 0.57],
    [0.64, 1.18, 0.23],
    [-0.64, 1.18, 0.23],
    GLASS[0],
    [0, -0.6, -1],
    GLASS[1],
  );
  block(b, 0, 1.19, 0.24, 0.66, 0.022, 0.025, CHROME);
  block(b, 0, 0.83, -0.2, 0.66, 0.02, 0.6, DARK);
  const hoop: Finish = matte(rgb("#26222C"));
  for (const s of [-1, 1]) {
    block(b, s * 0.34, 0.98, -0.55, 0.19, 0.18, 0.08, matte(rgb("#3A2B30")));
    block(b, s * 0.52, 1.07, -0.78, 0.035, 0.22, 0.045, hoop);
    block(b, s * 0.58, 1.13, -1.72, 0.035, 0.17, 0.11, DARK);
  }
  block(b, 0, 1.28, -0.78, 0.55, 0.035, 0.045, hoop);
  block(b, 0, 1.31, -1.78, 0.95, 0.03, 0.22, PAINT);
  for (const s of [-1, 1]) block(b, s * 0.96, 1.29, -1.78, 0.015, 0.1, 0.25, DARK);
  nose(b, 2.09, 0.56, 0.57);
  // Two tall bars.
  for (const s of [-1, 1]) end(b, -1.965, -1, s * 0.56, s * 0.68, 0.6, 0.92, TAIL);
  end(b, -1.965, -1, -0.4, 0.4, 0.52, 0.66, DARK);
}

function marlow(b: Builder, far: boolean): void {
  const charcoal = gloss(rgb("#2B2E33"));
  shell(b, MARLOW, far ? 9 : 31, {
    coarse: far,
    paint: (z, edge) => (z > 1.1 && edge >= 4 ? charcoal : PAINT),
  });
  block(b, 0, 1.57, -1.96, 0.72, 0.025, 0.17, charcoal);
  nose(b, 2.11, 0.72, 0.68);
  // Four squares.
  for (const x of [-0.72, -0.48, 0.34, 0.58]) end(b, -2.095, -1, x, x + 0.16, 0.74, 0.9, TAIL);
  end(b, -2.095, -1, -0.8, 0.8, 0.48, 0.64, DARK);
}

export function rivalModels(): Record<RivalId, Model> {
  const make: Record<RivalId, (b: Builder, far: boolean) => void> = { vesper, juno, marlow };
  return Object.fromEntries(
    RIVALS.map((id) => [id, model(make[id], axles(0.84, 1.3, -1.2, 0.35), 4.4, 1.94)]),
  ) as Record<RivalId, Model>;
}
