import { add, HULK_K, MURK, mul, WARD } from "./build";
import { define, type Spec } from "./define";

const W = 0;
const C = 1;

/** World 1, Mossglow Meadows (levels 1 to 15): multipliers and pools, Hulks, the charge meter, Lantern Swap. */
export const SPECS1: readonly (readonly [number, Spec])[] = [
  [1, { gates: [mul(1100, 340, 660, 2)], rows: [[120, MURK, 1, 40, 350, 650]] }],
  [
    2,
    {
      gates: [mul(1150, 80, 420, 2), mul(1150, 580, 920, 2)],
      rows: [[100, MURK, 1, 36, 150, 850]],
    },
  ],
  [
    3,
    {
      gates: [mul(1200, 100, 440, 2), mul(1200, 560, 900, 2), mul(800, 300, 700, 2)],
      rows: [
        [100, MURK, 3, 30, 150, 850],
        [800, MURK, 2, 24, 250, 750],
      ],
    },
  ],
  [
    4,
    {
      // QA pass: more Murk and a sturdier spire so steering is needed (levels 1-3 stay the gentle tutorials).
      pct: 150,
      hits: 45,
      gates: [add(1200, 100, 440, 12), mul(1200, 560, 900, 2), add(800, 300, 700, 10)],
      rows: [
        [100, MURK, 2, 30, 100, 900],
        [900, MURK, 2, 24, 200, 800],
      ],
    },
  ],
  [
    5,
    {
      // QA pass: more Murk and a sturdier spire so steering is needed (levels 1-3 stay the gentle tutorials).
      pct: 150,
      hits: 40,
      gates: [mul(1200, 80, 380, 2), mul(1200, 620, 920, 2), add(900, 380, 620, 16)],
      rows: [
        [100, MURK, 2, 36, 100, 900],
        [600, HULK_K, 3, 0, 450, 550],
        [900, MURK, 2, 24, 150, 850],
      ],
    },
  ],
  [
    6,
    {
      // QA pass: more Murk and a sturdier spire so steering is needed (levels 1-3 stay the gentle tutorials).
      pct: 150,
      hits: 30,
      gates: [mul(1250, 100, 420, 3), mul(1250, 580, 900, 2), mul(900, 300, 700, 2)],
      rows: [
        [100, MURK, 3, 30, 100, 900],
        [700, MURK, 3, 24, 100, 900],
      ],
    },
  ],
  [
    7,
    {
      // QA pass: more Murk and a sturdier spire so steering is needed (levels 1-3 stay the gentle tutorials).
      pct: 150,
      hits: 30,
      gates: [mul(1200, 100, 330, 3), mul(1200, 430, 890, 2), add(850, 350, 650, 20)],
      rows: [
        [100, MURK, 2, 32, 100, 900],
        [800, HULK_K, 2, 0, 300, 700],
        [1000, MURK, 3, 22, 100, 900],
      ],
    },
  ],
  [
    8,
    {
      // QA pass: more Murk and a sturdier spire so steering is needed (levels 1-3 stay the gentle tutorials).
      pct: 150,
      hits: 15,
      gates: [mul(1250, 100, 450, 2), mul(1250, 550, 900, 2), mul(1000, 350, 650, 3)],
      rows: [
        [100, MURK, 2, 14, 100, 900],
        [700, MURK, 2, 12, 100, 900],
        [1300, MURK, 3, 10, 100, 900],
      ],
    },
  ],
  [
    9,
    {
      gates: [mul(1200, 100, 400, 2), mul(1200, 600, 900, 3), add(900, 300, 700, 20)],
      rows: [
        [100, MURK, 2, 30, 100, 900],
        [500, HULK_K, 3, 0, 300, 400],
        [900, HULK_K, 3, 0, 600, 700],
        [1200, MURK, 2, 20, 100, 900],
      ],
    },
  ],
  [
    10,
    {
      gates: [
        mul(1200, 100, 450, 2, { tint: W }),
        mul(1200, 550, 900, 2, { tint: C }),
        add(900, 300, 700, 16),
      ],
      rows: [
        [100, MURK, 3, 26, 100, 900],
        [800, HULK_K, 2, 0, 450, 550],
        [1100, MURK, 3, 20, 100, 900],
      ],
    },
  ],
  [
    11,
    {
      gates: [
        mul(1250, 80, 320, 2, { tint: W }),
        mul(1250, 340, 660, 2, { tint: C }),
        mul(1250, 680, 920, 2, { tint: W }),
        add(850, 270, 730, 18),
      ],
      rows: [
        [100, MURK, 3, 24, 100, 900],
        [700, MURK, 3, 20, 100, 900],
        [1200, HULK_K, 2, 0, 400, 600],
      ],
    },
  ],
  [
    12,
    {
      // QA pass: more Murk and a sturdier spire so steering is needed (levels 1-3 stay the gentle tutorials).
      pct: 175,
      hits: 0,
      gates: [
        mul(1250, 100, 450, 3, { tint: W }),
        mul(1250, 550, 900, 3, { tint: C }),
        mul(900, 300, 700, 2),
      ],
      rows: [
        [100, MURK, 3, 22, 100, 900],
        [800, HULK_K, 3, 0, 250, 750],
        [1200, MURK, 3, 18, 100, 900],
      ],
    },
  ],
  [
    13,
    {
      gates: [
        mul(1250, 100, 450, 2, { tint: W }),
        mul(1250, 550, 900, 2, { tint: C }),
        mul(950, 100, 500, 3, { tint: C }),
        add(700, 420, 880, 20, { tint: W }),
      ],
      rows: [
        [100, MURK, 3, 20, 100, 900],
        [600, HULK_K, 2, 0, 300, 700],
        [1000, MURK, 3, 16, 100, 900],
        [1500, HULK_K, 2, 0, 300, 700],
      ],
    },
  ],
  [
    14,
    {
      gates: [mul(1200, 150, 450, 2, { tint: W }), mul(1200, 550, 850, 2, { tint: C })],
      rows: [
        [100, MURK, 3, 36, 100, 900],
        [1000, MURK, 3, 30, 100, 900],
        [2000, HULK_K, 2, 0, 250, 750],
        [2400, MURK, 3, 24, 100, 900],
      ],
    },
  ],
  [
    15,
    {
      gates: [
        mul(1250, 100, 440, 3, { tint: W }),
        mul(1250, 560, 900, 3, { tint: C }),
        mul(900, 300, 700, 2),
      ],
      phases: [50],
      rows: [
        [200, MURK, 2, 24, 100, 900],
        [900, WARD, 4, 0, 450, 550],
        [60, MURK, 3, 20, 100, 900, 1],
        [300, HULK_K, 2, 0, 300, 700, 1],
      ],
    },
  ],
];

export const WORLD1 = SPECS1.map(([id, spec]) => define(id, spec));
