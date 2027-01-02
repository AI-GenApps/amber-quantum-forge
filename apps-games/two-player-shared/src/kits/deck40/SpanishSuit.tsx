/** Ink for each suit, the same in every theme. */
export const SPANISH_INK = ["#245b9e", "#2f6b3a", "#8f5a00", "#b3282d"] as const;

const LINE = "#2b2438";

/** Swords, clubs, coins and cups: original drawings, each about 24 across around the origin. */
export function SpanishSuit({ suit }: { suit: number }) {
  const ink = SPANISH_INK[suit] as string;
  if (suit === 0)
    return (
      <g fill={ink}>
        <path d="M0-12L3-8V3H-3V-8Z" />
        <path d="M0-8V2" stroke="#fffdf6" stroke-width="0.9" />
        <circle cy="4.5" r="4" />
        <path d="M-7 2.5h14v3H-7z" />
        <path d="M-1.6 6h3.2v4h-3.2z" />
        <circle cy="10.5" r="2.2" />
      </g>
    );
  if (suit === 1)
    return (
      <g fill={ink}>
        <path d="M-7 12C-8 11-8 10-7 9L-3 4-5 2-2 1 1-4 0-7 3-7 5-11Q8-13 9-10Q10-8 8-7L5-4 7-2 3-1 0 3 1 6-2 6-5 11Q-6 13-7 12Z" />
        <path d="M-3 0C-9 1-11-3-11-6C-6-7-3-5-3 0ZM3 4C5-1 9 0 11 2C10 6 6 8 3 4Z" />
      </g>
    );
  if (suit === 2)
    return (
      <g>
        <circle r="11" fill="#f6c84c" stroke={ink} stroke-width="2.2" />
        <circle r="7.6" fill="none" stroke={ink} stroke-width="1" />
        <path d="M0-7L1.8-1.8 7 0 1.8 1.8 0 7-1.8 1.8-7 0-1.8-1.8Z" fill={ink} />
      </g>
    );
  return (
    <g fill={ink}>
      <path d="M-10-11H10C10-3 7 2 2 3V7L8 9V11.5H-8V9L-2 7V3C-7 2-10-3-10-11Z" />
      <path d="M-7-8H7" stroke="#fffdf6" stroke-width="1.6" />
    </g>
  );
}

/** What tops the page, the horse and the king, about 30 wide around the origin. */
export function SpanishFigure({ rank, suit }: { rank: number; suit: number }) {
  const ink = SPANISH_INK[suit] as string;
  const look = { fill: ink, stroke: LINE, "stroke-width": 1, "stroke-linejoin": "round" as const };
  if (rank === 7)
    return (
      <g {...look}>
        <path d="M-13 7Q0 13 13 7L9 3Q10-8 0-8Q-10-8-9 3Z" />
        <path d="M5-5Q7-15 17-14Q14-6 6-2Z" fill="#f6c84c" />
        <path d="M-9 3Q0 6 9 3" fill="none" stroke="#fffdf6" stroke-width="1.6" />
      </g>
    );
  if (rank === 8)
    return (
      <g {...look}>
        <path d="M-6 13Q-5 5 0 1Q-6 3-9 5L-13 1Q-8-2-6-8L-3-14 0-9Q11-9 11 3Q11 9 9 13Z" />
        <path d="M2-9Q10-6 10 4L8 11" fill="none" stroke="#f6c84c" stroke-width="2.4" />
        <circle cx="-3" cy="-4" r="1.4" fill="#fffdf6" stroke="none" />
      </g>
    );
  return (
    <g {...look}>
      <path d="M-13 9L-15-9-7-2 0-12 7-2 15-9 13 9Z" fill="#f6c84c" />
      <path d="M-13 4H13V9H-13Z" />
      <circle cy="-12" r="2" />
      <circle cx="-15" cy="-9" r="2" />
      <circle cx="15" cy="-9" r="2" />
    </g>
  );
}
