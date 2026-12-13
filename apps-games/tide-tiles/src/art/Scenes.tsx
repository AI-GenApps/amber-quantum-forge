import { Glyph } from "./glyphs";

/** Layered waves behind the home screen; the fallback for the `backdrop` slot. */
export function WaveBackdrop() {
  return (
    <svg
      class="tt-art-svg"
      viewBox="0 0 400 800"
      preserveAspectRatio="xMidYMax slice"
      aria-hidden="true"
      focusable="false"
    >
      <defs>
        <linearGradient id="tt-sky" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stop-color="#0B2A3A" />
          <stop offset="1" stop-color="#0F4256" />
        </linearGradient>
      </defs>
      <rect width="400" height="800" fill="url(#tt-sky)" />
      <path
        d="M0 640 Q 50 610 100 640 T 200 640 T 300 640 T 400 640 V800 H0 Z"
        fill="#14607A"
        opacity="0.55"
      />
      <path
        d="M0 690 Q 60 660 120 690 T 240 690 T 360 690 T 480 690 V800 H0 Z"
        fill="#1C8E94"
        opacity="0.5"
      />
      <path
        d="M0 740 Q 70 712 140 740 T 280 740 T 420 740 V800 H0 Z"
        fill="#2FB8A8"
        opacity="0.4"
      />
    </svg>
  );
}

const HERO_TIERS = [4, 7, 10, 6] as const;

/** A small cluster of finds for the home screen; the fallback for the `key-art` slot. */
export function HeroFallback() {
  return (
    <div class="tt-hero-tiles" aria-hidden="true">
      {HERO_TIERS.map((tier) => (
        <div
          key={tier}
          class="tt-hero-tile"
          style={{ "--tt-bg": `var(--tt-tile-${tier})`, color: `var(--tt-ink-${tier})` }}
        >
          <Glyph tier={tier} />
        </div>
      ))}
    </div>
  );
}

/** The daily board's badge; the fallback for the `daily-medallion` slot. */
export function MedallionFallback() {
  return (
    <div
      class="tt-medallion"
      aria-hidden="true"
      style={{ "--tt-bg": "var(--tt-tile-15)", color: "var(--tt-ink-15)" }}
    >
      <Glyph tier={15} />
    </div>
  );
}
