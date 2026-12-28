import type { Pick } from "@web-games/two-player-core/games/37-rock-paper-scissors";

export const PICK_NAME: Readonly<Record<Pick, string>> = {
  rock: "Pebble",
  paper: "Sheet",
  scissors: "Shears",
};

export interface PictogramProps {
  pick: Pick;
  /** Pixel size of the square drawing. */
  size?: number;
}

/**
 * The three choices as our own pictograms, drawn in a 100 by 100 box with `currentColor`: a faceted
 * pebble for rock, a folded sheet for paper and a pair of shears for scissors.
 */
export function Pictogram({ pick, size = 56 }: PictogramProps) {
  return (
    <svg
      class={`rps-glyph rps-glyph--${pick}`}
      viewBox="0 0 100 100"
      width={size}
      height={size}
      role="img"
      aria-label={PICK_NAME[pick]}
      data-pick={pick}
    >
      {pick === "rock" ? (
        <g>
          <path
            d="M20 62C12 44 24 26 46 22C66 18 86 30 86 50C86 70 70 82 50 82C36 82 25 74 20 62Z"
            fill="currentColor"
          />
          <path
            d="M34 40L52 34L68 46M52 34L50 58L34 62M50 58L70 64"
            fill="none"
            stroke="var(--duo-ink)"
            stroke-opacity="0.38"
            stroke-width="3.5"
            stroke-linecap="round"
            stroke-linejoin="round"
          />
        </g>
      ) : pick === "paper" ? (
        <g>
          <path d="M24 12H60L78 30V84Q78 88 74 88H28Q24 88 24 84Z" fill="currentColor" />
          <path d="M60 12V30H78Z" fill="var(--duo-ink)" fill-opacity="0.3" />
          <path
            d="M34 46H68M34 58H68M34 70H56"
            stroke="var(--duo-ink)"
            stroke-opacity="0.38"
            stroke-width="4"
            stroke-linecap="round"
          />
        </g>
      ) : (
        <g>
          <path
            d="M50 52L27 10L36 8L58 48ZM50 52L73 10L64 8L42 48Z"
            fill="currentColor"
            stroke="currentColor"
            stroke-width="3"
            stroke-linejoin="round"
          />
          <circle cx="33" cy="74" r="13" fill="none" stroke="currentColor" stroke-width="7" />
          <circle cx="67" cy="74" r="13" fill="none" stroke="currentColor" stroke-width="7" />
          <path d="M42 62L50 52L58 62" fill="none" stroke="currentColor" stroke-width="6" />
          <circle cx="50" cy="52" r="4" fill="var(--duo-ink)" />
        </g>
      )}
    </svg>
  );
}
