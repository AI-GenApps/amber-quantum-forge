import { across, add, burrows, CRAWL, HULK_K, half, MURK, mul, split, sub, WARD } from "./build";
import { define, type Spec } from "./define";

const W = 0;
const C = 1;

/** World 3, Drowned Reach (levels 31 to 45): prisms, burrows, gate chains, the shielded tower. */
export const SPECS3: readonly (readonly [number, Spec])[] = [
  [
    31,
    {
      gates: [
        split(1250, 300, 700),
        mul(1000, 80, 400, 3),
        mul(1000, 600, 920, 3),
        half(800, 330, 670),
      ],
      rows: [
        ...across(100, MURK, 3, 28),
        ...across(800, CRAWL, 2, 22),
        ...across(1300, MURK, 2, 22),
      ],
    },
  ],
  [
    32,
    {
      pct: 95,
      gates: [
        mul(1250, 80, 330, 3),
        half(1250, 340, 660),
        mul(1250, 670, 920, 3),
        add(850, 270, 730, 24),
      ],
      rows: [
        ...across(100, MURK, 2, 28),
        ...burrows(500, MURK, 3, 28),
        ...across(1100, CRAWL, 2, 22),
      ],
    },
  ],
  [
    33,
    {
      pct: 55,
      gates: [
        sub(1250, 330, 670, 25),
        mul(1250, 80, 320, 3),
        mul(1250, 680, 920, 3),
        split(900, 300, 700),
      ],
      rows: [
        ...across(100, MURK, 3, 34),
        ...burrows(700, CRAWL, 2, 39),
        ...across(1200, HULK_K, 2, 0),
      ],
    },
  ],
  [
    34,
    {
      pct: 60,
      gates: [
        split(1250, 300, 700),
        mul(1000, 80, 420, 3, { tint: W }),
        mul(1000, 580, 920, 3, { tint: C }),
        half(1000, 420, 580),
      ],
      rows: [
        ...across(100, MURK, 2, 25),
        ...burrows(600, MURK, 3, 22),
        ...across(1100, CRAWL, 3, 20),
      ],
    },
  ],
  [
    35,
    {
      pct: 75,
      gates: [
        mul(1250, 80, 330, 3),
        half(1250, 340, 660),
        mul(1250, 670, 920, 3),
        mul(900, 300, 620, 2, { amp: 160, period: 480 }),
      ],
      rows: [
        ...across(100, MURK, 2, 25),
        [700, WARD, 4, 0, 400, 600],
        ...burrows(900, CRAWL, 3, 22),
      ],
    },
  ],
  [
    36,
    {
      pct: 75,
      gates: [
        mul(1300, 80, 330, 2, { tint: W }),
        half(1150, 80, 330),
        mul(1000, 80, 330, 4, { tint: W }),
        sub(1300, 340, 660, 25),
        mul(1300, 670, 920, 3, { tint: C }),
      ],
      rows: [
        ...across(100, MURK, 3, 25),
        ...across(800, CRAWL, 3, 20),
        ...burrows(1300, MURK, 2, 22),
      ],
    },
  ],
  [
    37,
    {
      pct: 50,
      gates: [
        mul(1250, 300, 620, 3, { amp: 200, period: 300 }),
        mul(1000, 300, 620, 3, { amp: 200, period: 420, phase: 100 }),
        sub(1250, 340, 660, 25, { tint: W }),
        half(1100, 400, 600, { tint: W }),
        add(800, 270, 730, 24),
      ],
      rows: [
        ...across(100, MURK, 3, 31),
        ...across(800, CRAWL, 3, 25),
        ...burrows(1200, CRAWL, 2, 28),
      ],
    },
  ],
  [
    38,
    {
      pct: 65,
      gates: [
        mul(1250, 80, 330, 3, { tint: W }),
        half(1250, 340, 660),
        mul(1250, 670, 920, 3, { tint: C }),
        split(900, 300, 700),
      ],
      rows: [
        ...burrows(100, CRAWL, 2, 44),
        ...across(700, MURK, 3, 25),
        ...burrows(1100, CRAWL, 2, 44),
      ],
    },
  ],
  [
    39,
    {
      gates: [
        split(1250, 300, 700),
        sub(1000, 80, 420, 25),
        mul(1000, 580, 920, 3),
        half(1000, 420, 580),
        add(800, 270, 730, 24),
      ],
      rows: [
        ...across(100, MURK, 3, 22),
        ...burrows(700, MURK, 3, 20),
        ...across(1100, HULK_K, 3, 0),
      ],
    },
  ],
  [
    40,
    {
      pct: 40,
      gates: [
        mul(1250, 80, 330, 4),
        half(1250, 340, 660),
        mul(1250, 670, 920, 4),
        add(900, 270, 730, 24),
      ],
      shield: true,
      rows: [
        ...across(100, MURK, 3, 22),
        ...burrows(700, CRAWL, 2, 20),
        ...across(1100, MURK, 3, 20),
      ],
    },
  ],
  [
    41,
    {
      pct: 65,
      gates: [
        mul(1250, 80, 330, 3, { tint: C }),
        split(1250, 340, 660),
        mul(1250, 670, 920, 4, { tint: W }),
        half(900, 300, 700),
      ],
      shield: true,
      rows: [
        ...across(100, MURK, 3, 22),
        ...across(800, HULK_K, 3, 0),
        ...burrows(1200, CRAWL, 2, 20),
      ],
    },
  ],
  [
    42,
    {
      pct: 60,
      gates: [
        mul(1250, 80, 330, 4, { tint: W }),
        sub(1250, 340, 660, 25),
        mul(1250, 670, 920, 4, { tint: C }),
        add(900, 270, 730, 24),
      ],
      shield: true,
      rows: [
        ...burrows(100, MURK, 3, 20),
        ...across(700, CRAWL, 3, 20),
        ...burrows(1100, HULK_K, 2, 0),
      ],
    },
  ],
  [
    43,
    {
      pct: 80,
      gates: [
        mul(1250, 200, 500, 4, { amp: 150, period: 360 }),
        half(1250, 520, 800, { amp: 100, period: 480 }),
        mul(950, 100, 400, 3, { amp: 100, period: 540, phase: 150 }),
        split(950, 600, 900),
      ],
      shield: true,
      rows: [
        ...across(100, MURK, 2, 22),
        [600, WARD, 3, 0, 250, 350],
        [600, WARD, 3, 0, 650, 750],
        ...burrows(1100, CRAWL, 3, 20),
      ],
    },
  ],
  [
    44,
    {
      pct: 55,
      gates: [
        mul(1300, 80, 330, 3, { tint: W }),
        mul(1300, 340, 660, 3, { tint: C }),
        mul(1300, 670, 920, 3, { tint: W }),
        sub(1050, 300, 700, 25, { tint: W }),
        mul(800, 300, 700, 2, { tint: C }),
      ],
      shield: true,
      rows: [
        ...across(100, MURK, 3, 20),
        ...burrows(700, CRAWL, 3, 17),
        ...across(1100, CRAWL, 3, 17),
      ],
    },
  ],
  [
    45,
    {
      gates: [
        mul(1250, 80, 330, 4, { tint: W }),
        half(1250, 340, 660),
        mul(1250, 670, 920, 4, { tint: C }),
        mul(900, 300, 620, 2, { amp: 160, period: 480 }),
      ],
      shield: true,
      phases: [66, 33],
      rows: [
        ...across(200, MURK, 2, 25),
        [900, WARD, 4, 0, 400, 600],
        ...burrows(60, CRAWL, 2, 20, 1),
        [300, HULK_K, 2, 0, 450, 550, 1],
        ...burrows(60, MURK, 2, 17, 2),
        [300, WARD, 3, 0, 450, 550, 2],
      ],
    },
  ],
];

export const WORLD3 = SPECS3.map(([id, spec]) => define(id, spec));
