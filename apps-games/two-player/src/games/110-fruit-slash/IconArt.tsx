import type { Decoy, Fruit } from "@web-games/two-player-core/games/110-fruit-slash";

const OUTLINE = "#14162b";
const LINE = { stroke: OUTLINE, "stroke-width": 3, "stroke-linejoin": "round" } as const;

/** The eight icons, each drawn in a 100 by 100 box centred on the origin. Fruits are flat, decoys clearly are not. */
const ART: Readonly<Record<Fruit | Decoy, () => preact.JSX.Element>> = {
  "kiwi-half": () => (
    <g>
      <circle r="40" fill="#2ec4b6" {...LINE} />
      <circle r="33" fill="#a6dc5a" />
      <circle r="12" fill="#f4f1d0" />
      {Array.from({ length: 10 }, (_, i) => {
        const a = (i / 10) * Math.PI * 2;
        return (
          <circle key={i} cx={Math.cos(a) * 21} cy={Math.sin(a) * 21} r="2.6" fill={OUTLINE} />
        );
      })}
    </g>
  ),
  lemon: () => (
    <g transform="rotate(-24)">
      <path
        d="M -46 0 Q -36 -4 -30 -20 Q 0 -38 30 -20 Q 36 -4 46 0 Q 36 4 30 20 Q 0 38 -30 20 Q -36 4 -46 0 Z"
        fill="#ffd166"
        {...LINE}
      />
      <path
        d="M -22 -12 Q 0 -24 22 -12"
        stroke="#fff6cf"
        stroke-width="5"
        fill="none"
        stroke-linecap="round"
      />
      <path d="M 28 -26 Q 44 -44 50 -30 Q 40 -22 28 -26 Z" fill="#59b36b" {...LINE} />
    </g>
  ),
  "cherry-pair": () => (
    <g>
      <path
        d="M -18 20 Q -14 -20 6 -36 M 20 24 Q 18 -16 6 -36"
        stroke="#4d7f3b"
        stroke-width="4"
        fill="none"
        stroke-linecap="round"
      />
      <path d="M 6 -36 Q 26 -46 36 -30 Q 22 -24 6 -36 Z" fill="#59b36b" {...LINE} />
      <circle cx="-18" cy="22" r="17" fill="#e63950" {...LINE} />
      <circle cx="20" cy="26" r="17" fill="#e63950" {...LINE} />
      <circle cx="-23" cy="16" r="4" fill="#ffd0d6" />
      <circle cx="15" cy="20" r="4" fill="#ffd0d6" />
    </g>
  ),
  pear: () => (
    <g>
      <path
        d="M 0 -42 Q 14 -40 14 -22 Q 14 -12 26 4 Q 40 22 22 38 Q 0 48 -22 38 Q -40 22 -26 4 Q -14 -12 -14 -22 Q -14 -40 0 -42 Z"
        fill="#c3d96a"
        {...LINE}
      />
      <path
        d="M 0 -42 Q 2 -52 8 -54"
        stroke="#6b4a2f"
        stroke-width="4"
        fill="none"
        stroke-linecap="round"
      />
      <path d="M 6 -46 Q 22 -56 30 -46 Q 18 -38 6 -46 Z" fill="#59b36b" {...LINE} />
      <path
        d="M -14 8 Q -22 20 -14 30"
        stroke="#f1f6c4"
        stroke-width="5"
        fill="none"
        stroke-linecap="round"
      />
    </g>
  ),
  rock: () => (
    <g>
      <path d="M -40 22 L -34 -8 L -12 -30 L 20 -26 L 40 -2 L 38 24 Z" fill="#8d93a6" {...LINE} />
      <path
        d="M -34 -8 L -6 -4 L 20 -26 M -6 -4 L 4 24 M 40 -2 L 18 6 L 4 24"
        stroke={OUTLINE}
        stroke-width="2"
        fill="none"
        opacity="0.6"
      />
      <path d="M -26 -6 L -12 -22" stroke="#d4d8e6" stroke-width="4" stroke-linecap="round" />
    </g>
  ),
  boot: () => (
    <g>
      <path
        d="M -16 -40 H 16 V 2 Q 16 10 28 14 Q 42 20 42 30 V 38 H -34 V -4 Z"
        fill="#9a6440"
        {...LINE}
      />
      <rect x="-34" y="30" width="76" height="12" rx="4" fill="#4a3226" {...LINE} />
      <path
        d="M -16 -24 H 16 M -16 -12 H 16 M -16 0 H 16"
        stroke="#f4e3cf"
        stroke-width="3"
        stroke-linecap="round"
      />
      <path d="M -16 -40 H 16" stroke="#4a3226" stroke-width="7" />
    </g>
  ),
  urchin: () => (
    <g>
      {Array.from({ length: 14 }, (_, i) => {
        const a = (i / 14) * Math.PI * 2;
        return (
          <path
            key={i}
            d={`M ${Math.cos(a) * 20} ${Math.sin(a) * 20} L ${Math.cos(a) * 46} ${Math.sin(a) * 46}`}
            stroke="#5b3bb0"
            stroke-width="5"
            stroke-linecap="round"
          />
        );
      })}
      <circle r="24" fill="#8a5cf5" {...LINE} />
      <circle cx="-8" cy="-8" r="6" fill="#c9b3ff" />
    </g>
  ),
  teapot: () => (
    <g>
      <path
        d="M 26 -6 Q 52 -8 44 14 Q 40 26 24 20"
        stroke={OUTLINE}
        stroke-width="3"
        fill="none"
        stroke-linecap="round"
      />
      <path d="M -30 -4 L -46 -22 L -40 -26 L -22 -10 Z" fill="#f4e3cf" {...LINE} />
      <path d="M -32 -8 Q -34 32 0 34 Q 34 32 32 -8 Q 0 -22 -32 -8 Z" fill="#f4e3cf" {...LINE} />
      <path d="M -20 -14 Q 0 -28 20 -14" fill="#e6cfae" {...LINE} />
      <circle cy="-30" r="6" fill="#ff6b57" {...LINE} />
      <path
        d="M -16 6 Q 0 14 16 6"
        stroke="#4f9dff"
        stroke-width="4"
        fill="none"
        stroke-linecap="round"
      />
    </g>
  ),
};

export interface IconProps {
  name: Fruit | Decoy;
}

/** One icon of the stream, drawn in code. */
export function IconArt({ name }: IconProps) {
  return ART[name]();
}
