import {
  across,
  add,
  barrier,
  burrows,
  CRAWL,
  HULK_K,
  half,
  MURK,
  mul,
  split,
  sub,
  WARD,
} from "./build";
import { define, type Spec } from "./define";

const W = 0;
const C = 1;

/** World 4, Frostspire Crown (levels 46 to 60): barriers, then everything together. */
export const SPECS4: readonly (readonly [number, Spec])[] = [
  [
    46,
    {
      gates: [mul(1250, 80, 330, 3), mul(1250, 670, 920, 3), half(1000, 330, 670)],
      barriers: [barrier(1150, 330, 670)],
      rows: [
        ...across(100, MURK, 3, 22),
        ...across(800, CRAWL, 2, 20),
        ...across(1200, MURK, 3, 20),
      ],
    },
  ],
  [
    47,
    {
      pct: 50,
      gates: [
        mul(1300, 80, 330, 3, { tint: W }),
        mul(1300, 670, 920, 3, { tint: C }),
        add(850, 270, 730, 24),
      ],
      barriers: [barrier(1150, 330, 670), barrier(950, 80, 330)],
      rows: [
        ...across(100, MURK, 3, 22),
        ...burrows(700, MURK, 2, 20),
        ...across(1100, CRAWL, 3, 17),
      ],
    },
  ],
  [
    48,
    {
      pct: 45,
      gates: [mul(1300, 80, 330, 3), mul(1300, 670, 920, 3), split(950, 300, 700)],
      barriers: [barrier(1150, 400, 600)],
      rows: [
        ...across(100, MURK, 3, 22),
        ...across(800, HULK_K, 3, 0),
        ...burrows(1200, CRAWL, 2, 17),
      ],
    },
  ],
  [
    49,
    {
      gates: [
        mul(1300, 80, 330, 4, { tint: W }),
        mul(1000, 300, 620, 3, { amp: 180, period: 420 }),
        sub(1300, 670, 920, 25),
      ],
      barriers: [barrier(1150, 330, 670), barrier(1150, 80, 200)],
      rows: [
        ...across(100, MURK, 3, 20),
        ...burrows(700, CRAWL, 3, 17),
        ...across(1100, MURK, 3, 17),
      ],
    },
  ],
  [
    50,
    {
      gates: [
        mul(1300, 80, 330, 4, { tint: W }),
        sub(1300, 340, 660, 25, { tint: C }),
        mul(1300, 670, 920, 4, { tint: C }),
        mul(1000, 300, 620, 3, { amp: 180, period: 420 }),
      ],
      barriers: [barrier(1150, 340, 660)],
      rows: [
        ...across(100, MURK, 3, 20),
        ...across(700, CRAWL, 3, 17),
        ...burrows(1100, HULK_K, 2, 0),
      ],
    },
  ],
  [
    51,
    {
      gates: [
        split(1300, 300, 700),
        mul(1000, 80, 330, 4),
        mul(1000, 670, 920, 4),
        half(1000, 340, 660),
      ],
      barriers: [barrier(1150, 80, 300), barrier(1150, 700, 920), barrier(900, 340, 660)],
      rows: [
        ...across(100, MURK, 3, 20),
        ...burrows(700, MURK, 3, 17),
        ...across(1100, CRAWL, 3, 17),
      ],
    },
  ],
  [
    52,
    {
      gates: [
        mul(1300, 80, 330, 4, { tint: C }),
        half(1300, 340, 660),
        mul(1300, 670, 920, 4, { tint: W }),
        add(900, 270, 730, 24),
      ],
      barriers: [barrier(1100, 400, 600)],
      rows: [
        ...across(100, MURK, 2, 20),
        [600, WARD, 3, 0, 250, 350],
        [600, WARD, 3, 0, 650, 750],
        ...burrows(1000, CRAWL, 3, 17),
      ],
    },
  ],
  [
    53,
    {
      gates: [
        mul(1300, 80, 330, 4, { tint: W }),
        sub(1300, 340, 660, 25),
        mul(1300, 670, 920, 4, { tint: C }),
        split(1000, 300, 700),
        mul(800, 300, 620, 3, { amp: 180, period: 400 }),
      ],
      barriers: [barrier(1150, 340, 660)],
      rows: [
        ...across(100, MURK, 3, 17),
        ...burrows(600, CRAWL, 3, 17),
        ...across(1000, HULK_K, 3, 0),
      ],
    },
  ],
  [
    54,
    {
      gates: [
        mul(1300, 80, 330, 4),
        half(1300, 340, 660),
        mul(1300, 670, 920, 4),
        add(900, 270, 730, 24),
      ],
      shield: true,
      barriers: [barrier(1100, 400, 600)],
      rows: [
        ...across(100, MURK, 3, 17),
        ...burrows(700, CRAWL, 3, 17),
        ...across(1100, MURK, 3, 17),
      ],
    },
  ],
  [
    55,
    {
      gates: [
        mul(1250, 100, 400, 3, { tint: W }),
        mul(1250, 600, 900, 3, { tint: C }),
        half(1000, 330, 670),
        add(800, 270, 730, 24),
      ],
      barriers: [barrier(1100, 430, 570)],
      rows: [
        ...across(100, MURK, 3, 28),
        ...across(1200, CRAWL, 3, 25),
        ...burrows(2400, CRAWL, 3, 22),
        ...across(3600, HULK_K, 3, 0),
      ],
    },
  ],
  [
    56,
    {
      gates: [
        sub(1300, 80, 330, 25, { tint: W }),
        mul(1300, 340, 660, 4, { tint: C }),
        sub(1300, 670, 920, 25, { tint: C }),
        mul(1000, 100, 460, 3),
      ],
      barriers: [barrier(1150, 80, 300), barrier(1150, 700, 920), barrier(900, 400, 600)],
      rows: [
        ...across(100, MURK, 3, 17),
        ...across(700, CRAWL, 3, 17),
        ...burrows(1100, MURK, 3, 17),
      ],
    },
  ],
  [
    57,
    {
      gates: [
        mul(1300, 200, 500, 4, { amp: 150, period: 360 }),
        mul(1300, 520, 800, 4, { amp: 150, period: 480, phase: 200 }),
        half(1000, 330, 670),
        add(800, 270, 730, 24),
      ],
      barriers: [barrier(1120, 440, 560)],
      rows: [
        ...across(100, MURK, 2, 17),
        [600, WARD, 3, 0, 300, 700],
        ...across(900, HULK_K, 3, 0),
        ...burrows(1200, CRAWL, 3, 17),
      ],
    },
  ],
  [
    58,
    {
      gates: [
        mul(1300, 80, 330, 4, { tint: W }),
        sub(1300, 340, 660, 25),
        mul(1300, 670, 920, 4, { tint: C }),
        split(1000, 300, 700),
      ],
      shield: true,
      barriers: [barrier(1150, 340, 660)],
      rows: [
        ...burrows(100, CRAWL, 3, 17),
        ...across(700, MURK, 3, 17),
        ...burrows(1100, CRAWL, 3, 14),
      ],
    },
  ],
  [
    59,
    {
      gates: [
        mul(1300, 80, 330, 4, { tint: C }),
        half(1300, 340, 660),
        mul(1300, 670, 920, 4, { tint: W }),
        mul(1000, 300, 620, 3, { amp: 180, period: 380 }),
        sub(800, 100, 450, 25, { tint: W }),
      ],
      shield: true,
      barriers: [barrier(1150, 400, 600), barrier(900, 600, 900)],
      rows: [
        ...across(100, MURK, 3, 14),
        ...burrows(500, CRAWL, 3, 14),
        ...across(900, HULK_K, 3, 0),
        [1300, WARD, 3, 0, 400, 600],
      ],
    },
  ],
  [
    60,
    {
      gates: [
        mul(1300, 80, 330, 4, { tint: W }),
        half(1300, 340, 660),
        mul(1300, 670, 920, 4, { tint: C }),
        mul(1000, 300, 620, 3, { amp: 180, period: 400 }),
        split(800, 300, 700),
      ],
      shield: true,
      barriers: [barrier(1150, 400, 600)],
      phases: [66, 33, 15],
      rows: [
        ...across(200, MURK, 2, 20),
        [800, WARD, 3, 0, 400, 600],
        ...burrows(60, CRAWL, 2, 17, 1),
        [300, WARD, 2, 0, 250, 350, 1],
        [300, WARD, 2, 0, 650, 750, 1],
        ...across(60, CRAWL, 2, 17, 2),
        ...burrows(300, HULK_K, 2, 0, 2),
        ...across(60, MURK, 2, 14, 3),
        [300, WARD, 4, 0, 450, 550, 3],
      ],
    },
  ],
];

export const WORLD4 = SPECS4.map(([id, spec]) => define(id, spec));
