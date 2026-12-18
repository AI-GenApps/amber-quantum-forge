import type { GestureSink, Seat } from "@web-games/two-player-core";
import type { WheelieAction, WheelieView } from "@web-games/two-player-core/games/69-wheelie";
import { CAP_STEPS } from "@web-games/two-player-core/games/69-wheelie";
import { useEffect, useMemo, useRef } from "preact/hooks";
import type { SeatProps } from "../../catalog";
import { useSeatSink } from "../../input";
import { BikeArt, Gauge, OWN_BIKE, PedalPad, Scene } from "./art";
import "./wheelie.css";
import {
  BUTTON,
  CANVAS,
  capShare,
  clock,
  labelFor,
  type Pedal,
  pedalAt,
  SEAT_COLOUR,
  seatName,
} from "./frame";
import { useWheelieFeel } from "./useWheelieFeel";

interface Held {
  brake: boolean;
  throttle: boolean;
}

/**
 * Two pedals, one finger each. A finger counts for the pedal it is on, so sliding from one pad to
 * the other swaps them; a third finger never reaches this sink (the seat tracks two).
 */
const makeSink = (
  held: { current: Held },
  size: { current: { width: number; height: number } },
  submit: (action: WheelieAction) => boolean,
): GestureSink => {
  const fingers = new Map<number, Pedal>();
  const send = (): void => {
    const next: Held = {
      brake: [...fingers.values()].includes("brake"),
      throttle: [...fingers.values()].includes("throttle"),
    };
    if (next.brake === held.current.brake && next.throttle === held.current.throttle) return;
    held.current = next;
    submit({ type: "hold", ...next });
  };
  const place = (id: number, point: { x: number; y: number }): void => {
    const pedal = pedalAt(point, size.current);
    if (pedal) fingers.set(id, pedal);
    else fingers.delete(id);
    send();
  };
  const lift = (id: number): void => {
    fingers.delete(id);
    send();
  };
  return {
    down: place,
    move: (id, point) => {
      if (fingers.has(id) || pedalAt(point, size.current)) place(id, point);
    },
    up: lift,
    cancel: lift,
  };
};

/** One seat of One-Wheel Wonder: its own bike upright, the balance gauge, both times and two pedal pads. */
export function WheelieSeat(props: SeatProps<WheelieView, WheelieAction>) {
  const { seat, view, phase, submit, feel, isBot, size, reducedMotion } = props;
  const rival: Seat = seat === "p1" ? "p2" : "p1";
  const held = useRef<Held>({ brake: false, throttle: false });
  const sizeRef = useRef(size);
  sizeRef.current = size;
  const sink = useMemo(() => (isBot ? null : makeSink(held, sizeRef, submit)), [isBot, submit]);
  useSeatSink(sink);
  useWheelieFeel(seat, view, feel);

  // Pedals already down when the countdown ends take effect at once.
  useEffect(() => {
    if (phase === "playing" && (held.current.brake || held.current.throttle)) {
      submit({ type: "hold", ...held.current });
    }
  }, [phase, submit]);

  const mine = view.bikes[seat];
  const theirs = view.bikes[rival];
  const label = labelFor(mine, isBot, view.leadInLeft);
  const colour = SEAT_COLOUR[seat];

  return (
    <div
      class={`wh wh--${seat}`}
      data-testid={`wheelie-${seat}`}
      data-bike={mine.phase}
      data-reduced={reducedMotion ? "true" : "false"}
      data-brake={mine.brake ? "true" : "false"}
      data-throttle={mine.throttle ? "true" : "false"}
    >
      <svg
        class="wh__scene"
        width={size.width}
        height={size.height}
        viewBox={`0 0 ${CANVAS.width} ${CANVAS.height}`}
        preserveAspectRatio="xMidYMid meet"
        role="img"
        aria-label={`${seatName(seat)}'s bike, nose ${Math.round(mine.a)} degrees up, wheelie time ${clock(mine.held)}`}
      >
        <Scene tick={view.tick} still={reducedMotion} />
        <BikeArt
          seat={seat}
          angle={mine.a}
          x={OWN_BIKE.x}
          y={OWN_BIKE.y}
          testId={`wheelie-bike-${seat}`}
          phase={mine.phase}
        />
        <Gauge angle={mine.a} seat={seat} />
        <g data-testid={`wheelie-rival-${seat}`} data-time={theirs.held} data-phase={theirs.phase}>
          <rect x={10} y={8} width={134} height={58} rx={12} fill="#14162B" opacity={0.6} />
          <BikeArt
            seat={rival}
            angle={theirs.a}
            x={34}
            y={56}
            scale={0.26}
            testId={`wheelie-mini-${seat}`}
            phase={theirs.phase}
          />
          <text x={74} y={32} font-size={22} font-weight={800} fill={SEAT_COLOUR[rival]}>
            {clock(theirs.held)}
          </text>
          <rect x={74} y={42} width={60} height={7} rx={3.5} fill="#363A6B" />
          <rect
            x={74}
            y={42}
            width={60 * capShare(theirs.held)}
            height={7}
            rx={3.5}
            fill={SEAT_COLOUR[rival]}
          />
        </g>
        <text
          class="wh__time"
          data-testid={`wheelie-time-${seat}`}
          data-steps={mine.held}
          x={236}
          y={78}
          text-anchor="middle"
          fill={colour}
        >
          {clock(mine.held)}
        </text>
        <rect x={166} y={90} width={140} height={9} rx={4.5} fill="#363A6B" />
        <rect
          data-testid={`wheelie-bar-${seat}`}
          data-share={Math.round((mine.held / CAP_STEPS) * 100)}
          x={166}
          y={90}
          width={140 * capShare(mine.held)}
          height={9}
          rx={4.5}
          fill={colour}
        />
        <text
          class={`wh__label wh__label--${label.tone}`}
          data-testid={`wheelie-label-${seat}`}
          x={CANVAS.width / 2}
          y={240}
          text-anchor="middle"
        >
          {label.text}
        </text>
        <PedalPad pedal="brake" seat={seat} pressed={mine.brake} testId={`wheelie-brake-${seat}`} />
        <PedalPad
          pedal="throttle"
          seat={seat}
          pressed={mine.throttle}
          testId={`wheelie-throttle-${seat}`}
        />
        {isBot ? (
          <text class="wh__bot" x={CANVAS.width / 2} y={BUTTON.brake.y + 6} text-anchor="middle">
            Bot rides here
          </text>
        ) : null}
      </svg>
    </div>
  );
}
