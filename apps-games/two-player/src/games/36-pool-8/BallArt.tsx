import { BALL_R, type BallView, BLACK_ID } from "@web-games/two-player-core/games/36-pool-8";

/** Six pips in a ring: the black ball's mark, so the top seat reads it without a numeral. */
const PIPS = Array.from({ length: 6 }, (_, i) => {
  const a = (i * Math.PI) / 3;
  return { x: Math.cos(a) * 1.75, y: Math.sin(a) * 1.75 };
});

export interface BallProps {
  readonly ball: BallView;
  /** The colour of this ball's group. */
  readonly colour: string;
  readonly testId: string;
  /** A ring that shows the ball is a legal first touch or, for the cue, that it is the seat's shot. */
  readonly ring?: boolean;
  readonly ringColour?: string;
}

/** One ball: a coloured disc with a lighter centre and a highlight; the black ball wears a ring of pips. */
export function Ball({ ball, colour, testId, ring = false, ringColour = "#ffd166" }: BallProps) {
  const black = ball.id === BLACK_ID;
  const cue = ball.group === "cue";
  return (
    <g
      class={`pool-ball pool-ball--${ball.group}`}
      data-testid={testId}
      data-x={ball.x.toFixed(2)}
      data-y={ball.y.toFixed(2)}
      data-group={ball.group}
      transform={`translate(${ball.x.toFixed(2)} ${ball.y.toFixed(2)})`}
    >
      <circle class="pool-ball__shadow" cx="0.6" cy="0.9" r={BALL_R} />
      {ring ? <circle class="pool-ball__ring" r={BALL_R + 1.7} stroke={ringColour} /> : null}
      <circle class="pool-ball__body" r={BALL_R} fill={colour} />
      {cue ? null : <circle class="pool-ball__disc" r="1.55" />}
      {black
        ? PIPS.map((p) => (
            <circle key={`${p.x}-${p.y}`} class="pool-ball__pip" cx={p.x} cy={p.y} r="0.42" />
          ))
        : null}
      <circle class="pool-ball__shine" cx="-1.05" cy="-1.15" r="0.75" />
    </g>
  );
}
