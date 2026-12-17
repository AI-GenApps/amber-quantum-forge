import type { GestureSink, Seat } from "@web-games/two-player-core";
import {
  CHEESE_TO_WIN,
  type CheeseAction,
  type CheeseView,
} from "@web-games/two-player-core/games/80-cheese-dash";
import { useEffect, useMemo, useRef } from "preact/hooks";
import type { SeatProps } from "../../catalog";
import { useSeatSink } from "../../input";
import { CheeseWedge, MouseBody, PawArm, PawStrip, YardFloor } from "./art";
import "./cheeseDash.css";
import { frameFor, labelFor, SEAT_COLOUR, viewBoxOf } from "./frame";
import { useCheeseFeel } from "./useCheeseFeel";

/** Five wedge pips: filled for each cheese a seat has taken. */
function Pips({ count, colour, testId }: { count: number; colour: string; testId: string }) {
  return (
    <p class="cd__pips" data-testid={testId} data-count={count} style={{ color: colour }}>
      {Array.from({ length: CHEESE_TO_WIN }, (_, index) => (
        <svg key={index} width="20" height="16" viewBox="0 0 20 16" aria-hidden="true">
          <path
            d="M1 14 L1 6 L19 1 L19 14 Z"
            fill={index < count ? "#FFD166" : "none"}
            stroke={index < count ? "#D49A1F" : "currentColor"}
            stroke-width="1.8"
            stroke-linejoin="round"
          />
        </svg>
      ))}
    </p>
  );
}

/** The run pad: one finger per seat, press to run and release to turn. */
const makeSink = (
  finger: { current: number | null },
  submit: (action: CheeseAction) => boolean,
): GestureSink => {
  const lift = (id: number): void => {
    if (id !== finger.current) return;
    finger.current = null;
    submit({ type: "press", down: false });
  };
  return {
    down(id) {
      // A second finger in the same half is ignored.
      if (finger.current !== null) return;
      finger.current = id;
      submit({ type: "press", down: true });
    },
    move: () => undefined,
    up: (id) => lift(id),
    cancel: lift,
  };
};

/** One seat of Cheese Dash: its half of the shared yard, upright, with a big run pad. */
export function CheeseSeat(props: SeatProps<CheeseView, CheeseAction>) {
  const { seat, view, phase, submit, feel, isBot, size, reducedMotion } = props;
  const rival: Seat = seat === "p1" ? "p2" : "p1";
  const frame = useMemo(() => frameFor(size), [size]);
  const finger = useRef<number | null>(null);
  const sink = useMemo(() => (isBot ? null : makeSink(finger, submit)), [isBot, submit]);
  useSeatSink(sink);
  useCheeseFeel(seat, view, frame, feel);

  // A finger already down when the countdown ends starts running at once.
  useEffect(() => {
    if (phase === "playing" && finger.current !== null) submit({ type: "press", down: true });
  }, [phase, submit]);

  const me = view.mice[seat];
  const label = labelFor(view.winner, seat, isBot, me.pressed, me.dazed > 0);
  const state = view.winner === null ? "open" : view.winner === seat ? "won" : "lost";
  const turned = seat === "p2" ? "rotate(180 180 320)" : undefined;

  return (
    <div
      class={`cd cd--${seat}`}
      data-testid={`cheese-${seat}`}
      data-state={view.winner === "draw" ? "draw" : state}
      data-reduced={reducedMotion ? "true" : "false"}
      data-pressed={me.pressed ? "true" : "false"}
    >
      <svg
        class="cd__yard"
        width={size.width}
        height={size.height}
        viewBox={viewBoxOf()}
        preserveAspectRatio="xMidYMin meet"
        role="img"
        aria-label={`The yard from ${seat === "p1" ? "Red" : "Blue"}'s side: ${view.scores[seat]} cheese for you, ${view.scores[rival]} for the rival`}
      >
        <g transform={turned}>
          <YardFloor />
          {view.paws.map((paw) => (
            <PawStrip key={`s${paw.id}`} paw={paw} still={reducedMotion} />
          ))}
          {view.cheese ? <CheeseWedge at={view.cheese} still={reducedMotion} /> : null}
          {(["p1", "p2"] as const).map((who) => (
            <MouseBody
              key={who}
              seat={who}
              {...view.mice[who]}
              tick={view.tick}
              still={reducedMotion}
              mine={who === seat}
            />
          ))}
          {view.paws.map((paw) => (
            <PawArm key={`a${paw.id}`} paw={paw} />
          ))}
        </g>
      </svg>
      <Pips count={view.scores[seat]} colour={SEAT_COLOUR[seat]} testId={`cheese-own-${seat}`} />
      <Pips
        count={view.scores[rival]}
        colour={SEAT_COLOUR[rival]}
        testId={`cheese-rival-${seat}`}
      />
      <p
        class={`cd__pad cd__pad--${label.tone}${isBot ? " cd__pad--bot" : ""}`}
        data-testid={`cheese-label-${seat}`}
      >
        {label.text}
      </p>
    </div>
  );
}
