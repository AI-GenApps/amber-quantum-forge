import type { PuttView } from "@web-games/two-player-core/games/8-putt-shot";
import { BALL_UNITS, ballRadius, type Place } from "./frame";

const SEAT_VAR = { p1: "var(--duo-red, #ff6b57)", p2: "var(--duo-blue, #4f9dff)" } as const;

/** The ball trail of the shot in flight, dots that fade toward the tail. */
export function Trail({ view, place }: { view: PuttView; place: Place }) {
  const dots = view.trail;
  if (dots.length < 2) return null;
  return (
    <g data-testid="trail" data-dots={dots.length}>
      {dots.map((p, i) => {
        const at = place.at(p.x, p.y);
        return (
          <circle
            key={i}
            cx={at.x}
            cy={at.y}
            r="1.9"
            fill={SEAT_VAR[view.turn]}
            opacity={0.15 + (0.55 * (i + 1)) / dots.length}
          />
        );
      })}
    </g>
  );
}

/** The first part of the armed shot, as dots: the aim line the seat to move sees. */
export function Preview({ view, place, tone }: { view: PuttView; place: Place; tone: string }) {
  if (view.preview.length === 0) return null;
  return (
    <g data-testid="preview" data-dots={view.preview.length}>
      {view.preview.map((p, i) => {
        const at = place.at(p.x, p.y);
        return (
          <circle
            key={i}
            cx={at.x}
            cy={at.y}
            r={3 - (i / view.preview.length) * 1.2}
            fill={tone}
            opacity={1 - (i / view.preview.length) * 0.5}
          />
        );
      })}
    </g>
  );
}

/**
 * One seat's ball: white with a ring in the seat colour. The rival's ball is drawn faint, so each
 * seat reads the other's line without the two getting in each other's way. A holed ball is gone
 * into the cup.
 */
export function Ball({
  view,
  place,
  seat,
  patches = false,
}: {
  view: PuttView;
  place: Place;
  seat: "p1" | "p2";
  /** Game 100's ball wears a ring of coloured patches. */
  patches?: boolean;
}) {
  const ball = view.balls[seat];
  if (ball.holed) return null;
  const at = place.at(ball.x, ball.y);
  const r = ballRadius(place, BALL_UNITS);
  const own = seat === view.you;
  return (
    <g
      class={own ? "pt-ball pt-ball--own" : "pt-ball pt-ball--rival"}
      data-testid={`ball-${seat}`}
      data-x={ball.x.toFixed(2)}
      data-y={ball.y.toFixed(2)}
      opacity={own ? 1 : 0.5}
    >
      <circle cx={at.x + 1} cy={at.y + r * 0.6} r={r} class="pt-ball__shadow" />
      <circle cx={at.x} cy={at.y} r={r} class="pt-ball__body" stroke={SEAT_VAR[seat]} />
      {patches
        ? [0, 1, 2, 3, 4].map((i) => {
            const a = (i / 5) * Math.PI * 2 - Math.PI / 2;
            return (
              <circle
                key={i}
                cx={at.x + Math.cos(a) * r * 0.55}
                cy={at.y + Math.sin(a) * r * 0.55}
                r={r * 0.26}
                fill={SEAT_VAR[seat]}
              />
            );
          })
        : null}
      <circle cx={at.x + r * 0.32} cy={at.y + r * 0.32} r={r * 0.3} class="pt-ball__gloss" />
    </g>
  );
}
