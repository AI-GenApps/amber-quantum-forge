import { across, add, CRAWL, HULK_K, half, MURK, mul, sub, WARD } from "./build";
import { define, type Spec } from "./define";

const W = 0;
const C = 1;

/** World 2, Cinder Quarry (levels 16 to 30): tolls, halving, Crawlers, moving gates, tinted tolls. */
export const SPECS2: readonly (readonly [number, Spec])[] = [
  [
    16,
    {
      gates: [sub(1250, 330, 670, 20), mul(1250, 80, 320, 2), mul(1250, 680, 920, 2)],
      rows: [...across(100, MURK, 3, 30), ...across(900, MURK, 3, 24)],
    },
  ],
  [
    17,
    {
      gates: [
        half(1250, 330, 670),
        mul(1250, 80, 320, 3),
        mul(1250, 680, 920, 2),
        add(900, 270, 730, 20),
      ],
      rows: [...across(100, MURK, 3, 28), ...across(900, MURK, 3, 22)],
    },
  ],
  [
    18,
    {
      pct: 60,
      gates: [
        sub(1200, 80, 420, 15),
        mul(1200, 430, 640, 3),
        sub(1200, 650, 920, 15),
        add(800, 270, 730, 20),
      ],
      rows: [...across(100, MURK, 3, 30), ...across(1000, MURK, 3, 24)],
    },
  ],
  [
    19,
    {
      gates: [
        mul(1250, 80, 330, 2),
        half(1250, 340, 660),
        mul(1250, 670, 920, 2),
        mul(900, 300, 700, 2),
      ],
      rows: [
        ...across(100, MURK, 2, 28),
        ...across(700, CRAWL, 3, 22),
        ...across(1300, MURK, 2, 20),
      ],
    },
  ],
  [
    20,
    {
      gates: [
        sub(1250, 330, 670, 15),
        mul(1250, 80, 320, 3),
        mul(1250, 680, 920, 3),
        add(850, 270, 730, 24),
      ],
      rows: [
        ...across(100, MURK, 3, 26),
        ...across(800, HULK_K, 2, 0),
        ...across(1200, MURK, 3, 20),
      ],
    },
  ],
  [
    21,
    {
      gates: [
        mul(1200, 300, 640, 3, { amp: 160, period: 480 }),
        sub(1000, 330, 670, 20),
        add(800, 100, 500, 20),
      ],
      rows: [
        ...across(100, MURK, 3, 26),
        ...across(900, CRAWL, 2, 22),
        ...across(1300, MURK, 2, 20),
      ],
    },
  ],
  [
    22,
    {
      pct: 80,
      gates: [
        mul(1250, 200, 500, 3, { amp: 150, period: 540 }),
        sub(1250, 520, 800, 30),
        add(900, 100, 500, 20),
        half(900, 520, 900),
      ],
      rows: [
        ...across(100, MURK, 3, 24),
        ...across(800, HULK_K, 2, 0),
        ...across(1200, MURK, 3, 18),
      ],
    },
  ],
  [
    23,
    {
      pct: 80,
      gates: [mul(1250, 80, 330, 2), half(1250, 340, 660), mul(1250, 670, 920, 2)],
      rows: [
        ...across(100, CRAWL, 3, 20),
        ...across(700, CRAWL, 3, 16),
        ...across(1200, MURK, 2, 16),
      ],
    },
  ],
  [
    24,
    {
      pct: 90,
      gates: [
        sub(1250, 330, 670, 25, { tint: W }),
        mul(1250, 80, 320, 3, { tint: C }),
        mul(1250, 680, 920, 3, { tint: W }),
        add(900, 270, 730, 20),
      ],
      rows: [
        ...across(100, MURK, 3, 24),
        ...across(800, CRAWL, 2, 20),
        ...across(1300, MURK, 3, 16),
      ],
    },
  ],
  [
    25,
    {
      pct: 95,
      gates: [
        mul(1250, 80, 330, 3, { tint: C }),
        half(1250, 340, 660),
        mul(1250, 670, 920, 3, { tint: W }),
        add(900, 270, 730, 24),
      ],
      rows: [
        ...across(100, MURK, 2, 24),
        ...across(600, HULK_K, 4, 0),
        ...across(1200, HULK_K, 3, 0),
      ],
    },
  ],
  [
    26,
    {
      pct: 85,
      gates: [
        mul(1250, 300, 620, 3, { amp: 200, period: 360 }),
        mul(900, 300, 620, 2, { amp: 150, period: 600, phase: 200 }),
        sub(1100, 340, 660, 20),
      ],
      rows: [
        ...across(100, MURK, 3, 22),
        ...across(800, CRAWL, 3, 18),
        ...across(1300, MURK, 2, 16),
      ],
    },
  ],
  [
    27,
    {
      pct: 80,
      gates: [
        sub(1250, 330, 670, 20, { tint: W }),
        half(1000, 300, 700, { tint: C }),
        mul(1250, 80, 320, 3),
        mul(1250, 680, 920, 3),
      ],
      rows: [
        ...across(100, MURK, 3, 22),
        ...across(800, CRAWL, 2, 18),
        ...across(1300, HULK_K, 2, 0),
      ],
    },
  ],
  [
    28,
    {
      pct: 90,
      gates: [
        mul(1250, 80, 330, 3),
        half(1250, 340, 660),
        mul(1250, 670, 920, 3),
        add(900, 270, 730, 24),
      ],
      rows: [
        ...across(100, CRAWL, 3, 18),
        [700, WARD, 4, 0, 400, 600],
        ...across(900, CRAWL, 3, 16),
      ],
    },
  ],
  [
    29,
    {
      pct: 85,
      gates: [
        mul(1300, 80, 330, 3, { tint: W }),
        sub(1300, 340, 660, 20),
        mul(1300, 670, 920, 3, { tint: C }),
        mul(1050, 300, 620, 2, { amp: 150, period: 480 }),
        half(800, 100, 450),
        add(800, 550, 900, 24),
      ],
      rows: [
        ...across(100, MURK, 3, 20),
        ...across(700, CRAWL, 2, 16),
        ...across(1200, HULK_K, 2, 0),
      ],
    },
  ],
  [
    30,
    {
      gates: [
        mul(1250, 80, 330, 3, { tint: W }),
        half(1250, 340, 660),
        mul(1250, 670, 920, 3, { tint: C }),
        mul(900, 300, 620, 2, { amp: 150, period: 500 }),
      ],
      phases: [66, 33],
      rows: [
        ...across(200, MURK, 2, 22),
        [900, WARD, 3, 0, 250, 350],
        [900, WARD, 3, 0, 650, 750],
        ...across(60, CRAWL, 2, 18, 1),
        [300, HULK_K, 2, 0, 450, 550, 1],
        ...across(60, MURK, 2, 14, 2),
        [300, WARD, 3, 0, 450, 550, 2],
      ],
    },
  ],
];

export const WORLD2 = SPECS2.map(([id, spec]) => define(id, spec));
