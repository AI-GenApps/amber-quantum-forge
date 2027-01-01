import {
  type CardFeatures,
  type CardId,
  featuresOf,
} from "@web-games/two-player-core/games/7-tri-match";
import { fill } from "../../i18n";
import { plural } from "../../i18n/format";
import { text } from "./messages";

/** Drawing units of a card face: 50 wide, 64 tall. */
export const FACE_W = 50;
export const FACE_H = 64;

const TINT_HEX: Record<CardFeatures["tint"], string> = {
  coral: "#F2634E",
  teal: "#1FA89C",
  violet: "#7A55D6",
};

/** The three shapes, each fitted in a box about 26 units across and centred on the origin. */
const SHAPE_PATH: Record<CardFeatures["shape"], string> = {
  crescent: "M4 -11.3 A12 12 0 1 0 4 11.3 A13 13 0 0 1 4 -11.3 Z",
  hexagon: "M0 -12 L10.4 -6 L10.4 6 L0 12 L-10.4 6 L-10.4 -6 Z",
  star: "M0 -13 L3.2 -3.2 L13 0 L3.2 3.2 L0 13 L-3.2 3.2 L-13 0 L-3.2 -3.2 Z",
};

/** Where the one, two or three shapes sit on the face (centres, top to bottom). */
const SHAPE_ROWS: Record<1 | 2 | 3, readonly number[]> = {
  1: [0],
  2: [-14, 14],
  3: [-21, 0, 21],
};

const stripeId = (scope: string, tint: CardFeatures["tint"]): string =>
  `tm-stripe-${scope}-${tint}`;

/** The three stripe patterns of one seat's copy; shapes with a striped fill point at them. */
export function StripeDefs({ scope }: { scope: string }) {
  return (
    <svg class="tm-defs" width="0" height="0" aria-hidden="true" focusable="false">
      <defs>
        {(Object.keys(TINT_HEX) as CardFeatures["tint"][]).map((tint) => (
          <pattern
            key={tint}
            id={stripeId(scope, tint)}
            width="3.4"
            height="3.4"
            patternUnits="userSpaceOnUse"
          >
            <rect x="0" y="0" width="1.5" height="3.4" fill={TINT_HEX[tint]} />
          </pattern>
        ))}
      </defs>
    </svg>
  );
}

/** A card's face: one to three shapes of one tint and fill on off-white, drawn in code. */
export function CardFaceArt({ card, scope }: { card: CardId; scope: string }) {
  const f = featuresOf(card);
  const colour = TINT_HEX[f.tint];
  const paint =
    f.fill === "solid"
      ? colour
      : f.fill === "striped"
        ? `url(#${stripeId(scope, f.tint)})`
        : "none";
  return (
    <svg class="tm-face" viewBox={`0 0 ${FACE_W} ${FACE_H}`} aria-hidden="true" focusable="false">
      <rect
        x="1.5"
        y="1.5"
        width="47"
        height="61"
        rx="7"
        fill="#F4F1FA"
        stroke="#C9C4DE"
        stroke-width="1"
      />
      {SHAPE_ROWS[f.count].map((y) => (
        <path
          key={y}
          d={SHAPE_PATH[f.shape]}
          transform={`translate(25 ${32 + y}) scale(0.72)`}
          fill={paint}
          stroke={colour}
          stroke-width="2.6"
          stroke-linejoin="round"
        />
      ))}
    </svg>
  );
}

/** A card named in words, for assistive tools and tests: "2 striped teal stars". */
export const cardLabel = (card: CardId): string => {
  const f = featuresOf(card);
  return fill(text.card, {
    count: f.count,
    fill: text.fills[f.fill],
    tint: text.tints[f.tint],
    shape: plural(text.shapes[f.shape], f.count),
  });
};
