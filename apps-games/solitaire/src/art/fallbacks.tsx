import { SUIT_SYMBOL_ID } from "../cards/glyphs";

/** Code-drawn stand-ins for every generated art slot. */
export function KeyArtFallback() {
  return (
    <svg
      viewBox="0 0 160 100"
      class="fallback-art"
      preserveAspectRatio="xMidYMid slice"
      aria-hidden="true"
    >
      <defs>
        <radialGradient id="ka-glow" cx="70%" cy="40%" r="70%">
          <stop offset="0" stop-color="#F0CB7A" stop-opacity="0.45" />
          <stop offset="1" stop-color="#0F2E35" stop-opacity="0" />
        </radialGradient>
      </defs>
      <rect width="160" height="100" fill="#0F2E35" />
      <rect width="160" height="100" fill="url(#ka-glow)" />
      {[0, 1, 2, 3, 4].map((i) => (
        <g key={i} transform={`translate(${96 + i * 9} 54) rotate(${-24 + i * 12})`}>
          <rect x="-12" y="-34" width="24" height="34" rx="2.4" fill="#FBF5E6" stroke="#C9BC9C" />
          <use
            href={`#${SUIT_SYMBOL_ID(i % 4)}`}
            x="-5"
            y="-24"
            width="10"
            height="10"
            class={`sc-${i % 4}`}
          />
        </g>
      ))}
    </svg>
  );
}

export function TileFallback({ variant }: { variant: "klondike" | "spider" | "freecell" }) {
  return (
    <svg
      viewBox="0 0 80 60"
      class="fallback-art"
      preserveAspectRatio="xMidYMid slice"
      aria-hidden="true"
    >
      <rect width="80" height="60" fill="#174651" />
      {variant === "klondike"
        ? [0, 1, 2, 3, 4, 5, 6].map((i) => (
            <rect
              key={i}
              x={8 + i * 9}
              y={8 + i * 4}
              width="14"
              height="20"
              rx="2"
              fill="#0F2E35"
              stroke="#D9A441"
            />
          ))
        : null}
      {variant === "spider"
        ? [0, 1, 2, 3, 4, 5, 6, 7].map((i) => (
            <path
              key={i}
              d={`M40 6L${6 + i * 10} 54`}
              stroke="#D9A441"
              stroke-width="0.8"
              fill="none"
            />
          ))
        : null}
      {variant === "freecell"
        ? [0, 1, 2, 3].map((i) => (
            <rect
              key={i}
              x={10 + i * 16}
              y="10"
              width="12"
              height="17"
              rx="2"
              fill="none"
              stroke="#D9A441"
              stroke-dasharray="2 2"
            />
          ))
        : null}
      {variant === "freecell" ? (
        <rect x="34" y="34" width="12" height="17" rx="2" fill="#0F2E35" stroke="#D9A441" />
      ) : null}
    </svg>
  );
}

export function MedallionFallback({ tier }: { tier: number }) {
  return (
    <svg viewBox="0 0 48 48" class="fallback-art" aria-hidden="true">
      <circle cx="24" cy="24" r="21" fill="#D9A441" stroke="#8A6420" stroke-width="2" />
      <circle cx="24" cy="24" r="15" fill="none" stroke="#F0CB7A" stroke-width="1.5" />
      <path
        d="M24 12c1.4 4 6 6 6 11a6 6 0 0 1-12 0c0-2.4 1.2-3.6 2.4-4.8 0 2.4 1.2 3.6 2.4 3.6-.6-4.8 0-6 1.2-9.8Z"
        fill="#8A6420"
      />
      {tier > 0 ? (
        <text x="24" y="43" text-anchor="middle" font-size="7" fill="#1E2230">
          {tier}
        </text>
      ) : null}
    </svg>
  );
}
