import type { JSX } from "preact";

/**
 * Code-drawn tiles: one small illustrated object per material, in a 64 by 64 box. They are drawn
 * with translucent white and black over the tile colour, so every palette (normal, high contrast,
 * colour-blind) tints them correctly.
 */
const LIGHT = "rgba(255, 255, 255, 0.62)";
const SOFT = "rgba(255, 255, 255, 0.34)";
const DARK = "rgba(20, 12, 8, 0.42)";
const LINE = "rgba(20, 12, 8, 0.62)";

type Drawing = () => JSX.Element;

const Pebble: Drawing = () => (
  <g>
    <path
      d="M13 37c0-10 8-18 19-18s19 7 19 17-8 14-19 14-19-4-19-13z"
      fill={SOFT}
      stroke={LINE}
      stroke-width="2.4"
    />
    <path
      d="M36 44l4-5 5 1"
      fill="none"
      stroke={DARK}
      stroke-width="2"
      stroke-linecap="round"
      stroke-linejoin="round"
    />
    <circle cx="22" cy="40" r="1.6" fill={DARK} />
    <circle cx="30" cy="45" r="1.4" fill={DARK} />
    <ellipse cx="26" cy="30" rx="6" ry="3.2" fill={LIGHT} />
  </g>
);

const Sand: Drawing = () => (
  <g>
    <path
      d="M9 47c6-14 13-22 22-22 6 0 9 4 13 9 3 4 6 8 11 13z"
      fill={SOFT}
      stroke={LINE}
      stroke-width="2.4"
      stroke-linejoin="round"
    />
    <path
      d="M17 47c4-8 9-13 14-14"
      fill="none"
      stroke={DARK}
      stroke-width="2"
      stroke-linecap="round"
    />
    <circle cx="36" cy="38" r="1.8" fill={LINE} />
    <circle cx="43" cy="43" r="1.6" fill={LINE} />
    <circle cx="28" cy="43" r="1.6" fill={LINE} />
    <circle cx="33" cy="17" r="1.6" fill={LIGHT} />
    <circle cx="40" cy="13" r="1.4" fill={LIGHT} />
  </g>
);

const Glass: Drawing = () => (
  <g>
    <rect
      x="15"
      y="13"
      width="34"
      height="38"
      rx="7"
      fill={SOFT}
      stroke={LINE}
      stroke-width="2.4"
    />
    <path d="M22 44 40 20M29 47l14-19" stroke={LIGHT} stroke-width="3.4" stroke-linecap="round" />
    <path
      d="M20 22c3-4 7-5 11-5"
      fill="none"
      stroke={LIGHT}
      stroke-width="2.4"
      stroke-linecap="round"
    />
  </g>
);

const Lens: Drawing = () => (
  <g>
    <circle cx="32" cy="31" r="18" fill={SOFT} stroke={LINE} stroke-width="2.4" />
    <circle cx="32" cy="31" r="12" fill="none" stroke={LIGHT} stroke-width="2.4" />
    <path
      d="M22 26c2-5 6-8 11-8"
      fill="none"
      stroke={LIGHT}
      stroke-width="4"
      stroke-linecap="round"
    />
    <path d="M44 44l8 9" stroke={LINE} stroke-width="5" stroke-linecap="round" />
  </g>
);

const Prism: Drawing = () => (
  <g>
    <path
      d="M32 11 52 47H12z"
      fill={SOFT}
      stroke={LINE}
      stroke-width="2.4"
      stroke-linejoin="round"
    />
    <path d="M7 33l17 3" stroke={LIGHT} stroke-width="2.6" stroke-linecap="round" />
    <path d="M40 38l16-6" stroke="#FF5A4F" stroke-width="2.6" stroke-linecap="round" />
    <path d="M41 41l16-1" stroke="#FFD23F" stroke-width="2.6" stroke-linecap="round" />
    <path d="M41 44l15 5" stroke="#3AA0FF" stroke-width="2.6" stroke-linecap="round" />
  </g>
);

const Crystal: Drawing = () => (
  <g>
    <path
      d="M32 7 45 20v24L32 57 19 44V20z"
      fill={SOFT}
      stroke={LINE}
      stroke-width="2.4"
      stroke-linejoin="round"
    />
    <path d="M19 20 32 27 45 20M32 27v30" fill="none" stroke={LINE} stroke-width="1.8" />
    <path d="M24 22l8-9 5 6-8 7z" fill={LIGHT} />
  </g>
);

const Geode: Drawing = () => (
  <g>
    <circle cx="32" cy="32" r="21" fill={DARK} stroke={LINE} stroke-width="2.4" />
    <ellipse cx="32" cy="33" rx="14" ry="12" fill="#D8B6FF" stroke={LINE} stroke-width="1.8" />
    <path
      d="M22 40 26 27l4 11 4-14 4 14 4-11 4 13"
      fill="none"
      stroke="#7A3FB0"
      stroke-width="2.4"
      stroke-linejoin="round"
    />
    <circle cx="27" cy="29" r="2" fill={LIGHT} />
  </g>
);

const Sapphire: Drawing = () => (
  <g>
    <path
      d="M20 15h24l10 14-22 27L10 29z"
      fill="#3F6FE0"
      stroke={LINE}
      stroke-width="2.4"
      stroke-linejoin="round"
    />
    <path
      d="M10 29h44M20 15l6 14 6 27 6-27 6-14M26 29l6-14 6 14"
      fill="none"
      stroke={LINE}
      stroke-width="1.6"
    />
    <path d="M22 19h8l-4 8z" fill={LIGHT} />
  </g>
);

const Starglass: Drawing = () => (
  <g>
    <path
      d="M32 6l6 19 19 7-19 7-6 19-6-19-19-7 19-7z"
      fill={SOFT}
      stroke={LINE}
      stroke-width="2.4"
      stroke-linejoin="round"
    />
    <path d="M32 6v52M7 32h50" stroke={LIGHT} stroke-width="1.6" />
    <circle cx="50" cy="13" r="2.4" fill={LIGHT} />
    <circle cx="13" cy="50" r="2" fill={LIGHT} />
  </g>
);

const Moonstone: Drawing = () => (
  <g>
    <circle cx="32" cy="32" r="20" fill={LIGHT} stroke={LINE} stroke-width="2.4" />
    <path d="M40 15a18 18 0 1 0 0 34 14 14 0 1 1 0-34z" fill={DARK} />
    <circle cx="25" cy="25" r="2.6" fill="rgba(255,255,255,0.9)" />
    <path
      d="M12 12l3 3M52 12l-3 3M52 52l-3-3"
      stroke={LIGHT}
      stroke-width="2"
      stroke-linecap="round"
    />
  </g>
);

const Sunstone: Drawing = () => (
  <g>
    <circle cx="32" cy="32" r="12" fill={LIGHT} stroke={LINE} stroke-width="2.4" />
    <path
      d="M32 6v10M32 48v10M6 32h10M48 32h10M14 14l7 7M43 43l7 7M50 14l-7 7M21 43l-7 7"
      stroke={LINE}
      stroke-width="3.4"
      stroke-linecap="round"
    />
    <circle cx="28" cy="28" r="3" fill="rgba(255,255,255,0.95)" />
  </g>
);

const ForgeHeart: Drawing = () => (
  <g>
    <path
      d="M32 56C12 42 10 24 21 17c5-3 10-1 11 5 1-6 6-8 11-5 11 7 9 25-11 39z"
      fill="#FFE2A8"
      stroke={LINE}
      stroke-width="2.4"
      stroke-linejoin="round"
    />
    <path d="M32 50C21 41 20 31 26 27c3-2 6 0 6 4 0-4 3-6 6-4 6 4 5 14-6 23z" fill="#FF7A2E" />
    <path
      d="M26 24c2-3 5-3 6 0"
      fill="none"
      stroke={LIGHT}
      stroke-width="2.2"
      stroke-linecap="round"
    />
  </g>
);

const Catalyst: Drawing = () => (
  <g>
    <circle
      cx="32"
      cy="32"
      r="24"
      fill="none"
      stroke="#2E9BE8"
      stroke-width="2.6"
      stroke-dasharray="4 5"
    />
    <path
      d="M32 9l6 17 17 6-17 6-6 17-6-17-17-6 17-6z"
      fill="#FF7A45"
      stroke={LINE}
      stroke-width="2.4"
      stroke-linejoin="round"
    />
    <circle cx="32" cy="32" r="5" fill="#FFF3D6" />
  </g>
);

export const DRAWINGS: readonly Drawing[] = [
  Pebble,
  Sand,
  Glass,
  Lens,
  Prism,
  Crystal,
  Geode,
  Sapphire,
  Starglass,
  Moonstone,
  Sunstone,
  ForgeHeart,
];
export const CATALYST_DRAWING: Drawing = Catalyst;
