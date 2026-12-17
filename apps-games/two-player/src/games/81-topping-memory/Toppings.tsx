import { TOPPING_NAMES } from "@web-games/two-player-core/games/81-topping-memory";

export const toppingName = (topping: number): string => TOPPING_NAMES[topping] ?? "topping";

/** The six toppings as our own top-down shapes in a 40 by 40 box; each reads at any rotation. */
const SHAPES: readonly (() => preact.JSX.Element)[] = [
  // 0 tomato: a red disc, a paler ring, seed pockets and a green star
  () => (
    <g>
      <circle cx="20" cy="20" r="17" fill="#e5392e" />
      <circle cx="20" cy="20" r="11.5" fill="#ff7b66" />
      <ellipse cx="20" cy="12.5" rx="2.2" ry="3.6" fill="#ffe3a8" />
      <ellipse cx="13.5" cy="23" rx="2.2" ry="3.6" fill="#ffe3a8" transform="rotate(-60 13.5 23)" />
      <ellipse cx="26.5" cy="23" rx="2.2" ry="3.6" fill="#ffe3a8" transform="rotate(60 26.5 23)" />
      <path
        d="M20 16.5L22 19L24.8 19.4L22.7 21.5L23.3 24.3L20 22.8L16.7 24.3L17.3 21.5L15.2 19.4L18 19Z"
        fill="#3a9e4f"
      />
    </g>
  ),
  // 1 mushroom: a brown cap with a pale rim and cream spots
  () => (
    <g>
      <circle cx="20" cy="20" r="17" fill="#f1dfc2" />
      <circle cx="20" cy="20" r="14" fill="#a8703f" />
      <circle cx="14" cy="15" r="2.6" fill="#f1dfc2" />
      <circle cx="25" cy="13.5" r="2" fill="#f1dfc2" />
      <circle cx="24" cy="24" r="3" fill="#f1dfc2" />
      <circle cx="14.5" cy="26" r="1.8" fill="#f1dfc2" />
    </g>
  ),
  // 2 basil: two green leaves with a vein each
  () => (
    <g>
      <ellipse cx="14" cy="19" rx="6.5" ry="13" fill="#38a65a" transform="rotate(-32 14 19)" />
      <ellipse cx="26.5" cy="21" rx="6.5" ry="13" fill="#4cc06b" transform="rotate(32 26.5 21)" />
      <path
        d="M17.5 8L10 31M23 10L31 33"
        stroke="#1f6b3a"
        stroke-width="1.6"
        stroke-linecap="round"
        fill="none"
      />
    </g>
  ),
  // 3 cheese: a pale gold crumble with holes
  () => (
    <g>
      <path
        d="M6 15L19 5L34 11L33 27L19 35L6 27Z"
        fill="#ffe58a"
        stroke="#d9a93a"
        stroke-width="2"
        stroke-linejoin="round"
      />
      <circle cx="15" cy="17" r="3" fill="#e9b94a" />
      <circle cx="26" cy="15" r="2" fill="#e9b94a" />
      <circle cx="22" cy="27" r="3.2" fill="#e9b94a" />
    </g>
  ),
  // 4 anchovy: a small fish, body, tail, stripe and eye
  () => (
    <g>
      <path d="M31 20L38 13V27Z" fill="#6f87ab" />
      <ellipse cx="18" cy="20" rx="14" ry="7.5" fill="#8fa8cc" />
      <path
        d="M6 20Q18 15 30 20"
        stroke="#4d6489"
        stroke-width="1.6"
        fill="none"
        stroke-linecap="round"
      />
      <circle cx="9.5" cy="18" r="1.8" fill="#14162b" />
    </g>
  ),
  // 5 salami: two maroon discs with pale specks
  () => (
    <g>
      <circle cx="14" cy="14.5" r="10.5" fill="#9e2f3a" />
      <circle cx="26.5" cy="25.5" r="10.5" fill="#b53a46" />
      <circle cx="11" cy="12" r="1.5" fill="#f3b9b0" />
      <circle cx="17" cy="17.5" r="1.3" fill="#f3b9b0" />
      <circle cx="24" cy="23" r="1.5" fill="#f3b9b0" />
      <circle cx="29.5" cy="28" r="1.3" fill="#f3b9b0" />
    </g>
  ),
];

/** The bare drawing, for placing inside another SVG. */
export const ToppingShape = ({ topping }: { topping: number }) => SHAPES[topping]?.() ?? null;

export interface GlyphProps {
  topping: number;
  size: number;
}

/** One topping drawn at `size` pixels. */
export function ToppingGlyph({ topping, size }: GlyphProps) {
  return (
    <svg
      class={`tm-glyph tm-glyph--${toppingName(topping)}`}
      viewBox="0 0 40 40"
      width={size}
      height={size}
      aria-hidden="true"
    >
      <ToppingShape topping={topping} />
    </svg>
  );
}
