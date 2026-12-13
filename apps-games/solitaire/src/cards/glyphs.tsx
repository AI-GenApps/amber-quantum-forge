/**
 * Original suit glyphs and court emblems on a 24 x 24 grid, shared through one hidden SVG sprite.
 * Suit indices follow the core: 0 clubs, 1 diamonds, 2 hearts, 3 spades.
 */
export const SUIT_PATHS: readonly string[] = [
  // clubs: three overlapping discs on a flared foot
  "M12 2.8a4.6 4.6 0 0 1 3.2 7.9 4.6 4.6 0 1 1-1.6 7.6c.2 1.9 1 3.1 2.6 3.7H7.8c1.6-.6 2.4-1.8 2.6-3.7a4.6 4.6 0 1 1-1.6-7.6A4.6 4.6 0 0 1 12 2.8Z",
  // diamonds: soft rhombus with a longer lower tip
  "M12 2.2c1.6 2.6 5.2 6.2 7.8 8.4-1.6 1.6-5.2 5-7.8 11.2-2.6-6.2-6.2-9.6-7.8-11.2C6.8 8.4 10.4 4.8 12 2.2Z",
  // hearts: flattened cleft, tapered point
  "M12 21.6C6 17.2 2.4 13.8 2.4 9.5c0-3.2 2.3-5.3 5.2-5.3 1.9 0 3.4.9 4.4 2.5 1-1.6 2.5-2.5 4.4-2.5 2.9 0 5.2 2.1 5.2 5.3 0 4.3-3.6 7.7-9.6 12.1Z",
  // spades: leaf body, short stem
  "M12 2.2c4.6 3.4 9 7.2 9 11.4 0 2.9-2.2 4.7-4.6 4.7-1.7 0-3-.7-3.9-1.9.2 2.8 1 4.2 3 5.4H8.5c2-1.2 2.8-2.6 3-5.4-.9 1.2-2.2 1.9-3.9 1.9C5.2 18.3 3 16.5 3 13.6c0-4.2 4.4-8 9-11.4Z",
];

export const SUIT_SYMBOL_ID = (suit: number): string => `sg-${suit}`;

/** Court emblems drawn on a 40 x 40 grid (original heraldic marks, not portraits). */
const EMBLEMS: Readonly<Record<string, string>> = {
  king: "M6 30h28v4H6zM6 28L4 12l9 7 7-11 7 11 9-7-2 16z",
  queen:
    "M8 33h24v3H8zM20 30c-6 0-10-3-10-8 3 3 6 4 10 4s7-1 10-4c0 5-4 8-10 8zM20 5v13M12 8l4 11M28 8l-4 11M5 14l8 6M35 14l-8 6",
  jack: "M20 4c6 3 8 9 5 14-1-3-3-5-5-5s-4 2-5 5c-3-5-1-11 5-14zM9 22h22v6c0 5-4 8-11 10-7-2-11-5-11-10z",
};

export const emblemPath = (rank: number): string => {
  if (rank === 13) return EMBLEMS.king as string;
  return rank === 12 ? (EMBLEMS.queen as string) : (EMBLEMS.jack as string);
};

export function GlyphSprite() {
  return (
    <svg
      class="sol-sprite"
      width="0"
      height="0"
      aria-hidden="true"
      focusable="false"
      data-sprite="glyphs"
    >
      <defs>
        {SUIT_PATHS.map((path, suit) => (
          <symbol id={SUIT_SYMBOL_ID(suit)} viewBox="0 0 24 24" key={SUIT_SYMBOL_ID(suit)}>
            <path
              d={path}
              fill="currentColor"
              stroke-linejoin="round"
              stroke-width="0.8"
              stroke="currentColor"
            />
          </symbol>
        ))}
        {Object.entries(EMBLEMS).map(([name, path]) => (
          <symbol id={`em-${name}`} viewBox="0 0 40 40" key={name}>
            <path
              d={path}
              fill="currentColor"
              stroke-linejoin="round"
              stroke-width="1.6"
              stroke="currentColor"
            />
          </symbol>
        ))}
        <BackPatterns />
      </defs>
    </svg>
  );
}

/** Code-drawn card back designs, used when the generated art file is missing. */
export const BACK_IDS = [
  "brass-lattice",
  "moth-wing",
  "tidepool",
  "quilt",
  "constellation",
] as const;

function BackPatterns() {
  return (
    <>
      <pattern id="bk-brass-lattice" width="20" height="28" patternUnits="userSpaceOnUse">
        <rect width="20" height="28" fill="#0F2E35" />
        <path d="M10 2l8 12-8 12-8-12z" fill="none" stroke="#D9A441" stroke-width="1.6" />
        <path d="M10 8l4 6-4 6-4-6z" fill="#D9A441" opacity="0.55" />
      </pattern>
      <pattern id="bk-moth-wing" width="24" height="24" patternUnits="userSpaceOnUse">
        <rect width="24" height="24" fill="#0A2026" />
        <path
          d="M12 12C6 4 2 8 3 14c1 5 6 6 9-2zM12 12c6-8 10-4 9 2-1 5-6 6-9-2z"
          fill="#EADFC4"
          opacity="0.7"
        />
        <circle cx="12" cy="12" r="2" fill="#C8432F" />
      </pattern>
      <pattern id="bk-tidepool" width="30" height="30" patternUnits="userSpaceOnUse">
        <rect width="30" height="30" fill="#174651" />
        <circle cx="15" cy="15" r="12" fill="none" stroke="#6FD3D0" stroke-width="1.4" />
        <circle cx="15" cy="15" r="7" fill="none" stroke="#D9A441" stroke-width="1.4" />
        <circle cx="15" cy="15" r="2.6" fill="#D9A441" />
      </pattern>
      <pattern id="bk-quilt" width="24" height="24" patternUnits="userSpaceOnUse">
        <rect width="24" height="24" fill="#2A1636" />
        <path d="M0 0l12 12L0 24zM24 0L12 12l12 12z" fill="#3F2552" />
        <path d="M12 0l12 12-12 12L0 12z" fill="none" stroke="#F0CB7A" stroke-width="1.2" />
      </pattern>
      <pattern id="bk-constellation" width="36" height="36" patternUnits="userSpaceOnUse">
        <rect width="36" height="36" fill="#0A2026" />
        <path d="M6 30L18 8l12 22M10 20h16" fill="none" stroke="#D9A441" stroke-width="1" />
        <circle cx="18" cy="8" r="2.2" fill="#F0CB7A" />
        <circle cx="6" cy="30" r="1.6" fill="#F0CB7A" />
        <circle cx="30" cy="30" r="1.6" fill="#F0CB7A" />
      </pattern>
    </>
  );
}
