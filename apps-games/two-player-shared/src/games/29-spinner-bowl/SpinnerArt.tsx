import { BOWL_RADIUS } from "@web-games/two-player-core/games/29-spinner-bowl";
import { PAD_AT, squeezing } from "./bowl";

const LOBES = Array.from({ length: 9 }, (_, n) => (n / 9) * Math.PI * 2);
const GRAIN = [
  [-30, -20],
  [24, -34],
  [38, 12],
  [-12, 36],
  [-40, 22],
  [8, -8],
  [30, 40],
  [-26, -46],
];

/** The sand bowl: a rounded rim lip, a darker slope, a lighter dished floor that shrinks in the squeeze. */
export function Bowl({ radius }: { radius: number }) {
  return (
    <g class="sb-bowl" data-testid="sb-bowl" data-radius={radius.toFixed(1)}>
      <circle class="sb-lip" r={BOWL_RADIUS + 4.5} />
      <circle class="sb-slope" r={BOWL_RADIUS} />
      <circle class="sb-floor" r={radius} />
      <circle class="sb-dish" r={radius * 0.58} />
      {GRAIN.map(([x, y]) => (
        <circle key={`${x}:${y}`} class="sb-grain" cx={x} cy={y} r="0.9" />
      ))}
      {squeezing(radius) ? <circle class="sb-edge" data-testid="sb-squeeze" r={radius} /> : null}
    </g>
  );
}

/** A ring pad outside the bowl, in a seat's colour: where a fallen spinner lands. */
export function Pad({
  y,
  colour,
  lit,
  testId,
}: {
  y: number;
  colour: string;
  lit: boolean;
  testId: string;
}) {
  return (
    <g
      class={`sb-pad${lit ? " sb-pad--lit" : ""}`}
      data-testid={testId}
      transform={`translate(0 ${y})`}
    >
      <circle class="sb-pad__ring" r="9" style={{ stroke: colour }} />
      <circle class="sb-pad__core" r="4.5" style={{ fill: colour }} />
    </g>
  );
}

export const padY = (top: boolean): number => (top ? -PAD_AT : PAD_AT);

interface TopProps {
  x: number;
  y: number;
  colour: string;
  angle: number;
  scale: number;
  testId: string;
  /** The seat's own spinner gets a ring under it so each player finds theirs at once. */
  own: boolean;
  fallen: boolean;
  danger: boolean;
}

/** A chunky top seen from above: scalloped edge, body, centre cap and a faint spin streak. */
export function Top({ x, y, colour, angle, scale, testId, own, fallen, danger }: TopProps) {
  return (
    <g
      class={`sb-top${own ? " sb-top--own" : ""}${fallen ? " sb-top--fallen" : ""}${danger ? " sb-top--danger" : ""}`}
      data-testid={testId}
      data-x={x.toFixed(2)}
      data-y={y.toFixed(2)}
      transform={`translate(${x} ${-y}) scale(${scale})`}
    >
      <ellipse class="sb-top__shadow" cx="1.5" cy="2.2" rx="7.6" ry="6.2" />
      {own ? <circle class="sb-top__you" r="10.2" /> : null}
      <g transform={`rotate(${angle})`}>
        {LOBES.map((a) => (
          <circle
            key={a}
            class="sb-top__lobe"
            cx={Math.cos(a) * 5.2}
            cy={Math.sin(a) * 5.2}
            r="2.3"
            style={{ fill: colour }}
          />
        ))}
        <circle class="sb-top__body" r="5.6" style={{ fill: colour }} />
        <circle class="sb-top__inner" r="3.6" />
        <path class="sb-top__streak" d="M-4.6 -1.2 A4.8 4.8 0 0 1 1.2 -4.6" />
        <path class="sb-top__streak" d="M4.6 1.2 A4.8 4.8 0 0 1 -1.2 4.6" />
        <circle class="sb-top__cap" r="1.9" />
      </g>
    </g>
  );
}

/** A little ring of dust where two tops met, growing as it fades. */
export function Dust({ x, y, since }: { x: number; y: number; since: number }) {
  const grow = 1 + since * 0.35;
  return (
    <g
      class="sb-dust"
      data-testid="sb-dust"
      transform={`translate(${x} ${-y})`}
      opacity={Math.max(0, 1 - since / 18)}
    >
      {[0, 1, 2, 3, 4].map((n) => {
        const a = (n / 5) * Math.PI * 2 + 0.4;
        return (
          <circle
            key={n}
            class="sb-dust__puff"
            cx={Math.cos(a) * 3 * grow}
            cy={Math.sin(a) * 3 * grow}
            r={1.6 + since * 0.1}
          />
        );
      })}
    </g>
  );
}

/** The ripple where a spinner went over the rim, in the colour of the seat that fell. */
export function Splash({
  x,
  y,
  since,
  colour,
}: {
  x: number;
  y: number;
  since: number;
  colour: string;
}) {
  return (
    <g
      class="sb-splash"
      data-testid="sb-splash"
      transform={`translate(${x} ${-y})`}
      opacity={Math.max(0, 1 - since / 40)}
    >
      <circle class="sb-splash__ring" r={6 + since * 0.6} style={{ stroke: colour }} />
      <circle class="sb-splash__ring" r={3 + since * 0.35} style={{ stroke: colour }} />
    </g>
  );
}
