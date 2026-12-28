import { CAR_R, type CarView } from "@web-games/two-player-core/games/39-circuit-cars";
import { degrees } from "./field";

export interface RacerProps {
  readonly car: CarView;
  readonly colour: string;
  readonly testId: string;
  /** Draws the dust trail; off when motion is reduced. */
  readonly dust: boolean;
}

/** The dust puffs behind a moving car, in the car's own frame (it faces +x). */
const PUFFS = [
  { x: -5.4, r: 1.1, o: 0.34 },
  { x: -7.6, r: 0.85, o: 0.24 },
  { x: -9.6, r: 0.6, o: 0.14 },
] as const;

/**
 * A round-nosed toy racer: a rounded body in the seat's colour, a light stripe, a driver dot and
 * four small wheels. It faces along its heading; the rest of the picture does not turn with it.
 */
export function Racer({ car, colour, testId, dust }: RacerProps) {
  const moving = car.speed > 8;
  return (
    <g
      class="cars-racer"
      data-testid={testId}
      data-x={car.x.toFixed(2)}
      data-y={car.y.toFixed(2)}
      data-heading={car.heading.toFixed(3)}
      data-speed={car.speed.toFixed(1)}
      data-lap={car.lap}
      transform={`translate(${car.x.toFixed(2)} ${car.y.toFixed(2)}) rotate(${degrees(car.heading).toFixed(1)})`}
    >
      {dust && moving
        ? PUFFS.map((p) => (
            <circle key={p.x} class="cars-dust" cx={p.x} cy="0" r={p.r} opacity={p.o} />
          ))
        : null}
      <ellipse class="cars-racer__shadow" cx="0.5" cy="0.8" rx={CAR_R * 1.4} ry={CAR_R * 0.95} />
      {[-2.6, 2.6].flatMap((x) =>
        [-2.7, 2.7].map((y) => (
          <rect
            key={`${x}${y}`}
            class="cars-wheel"
            x={x - 1}
            y={y - 0.6}
            width="2"
            height="1.2"
            rx="0.5"
          />
        )),
      )}
      <rect
        class="cars-racer__body"
        x="-4"
        y="-2.2"
        width="8"
        height="4.4"
        rx="2.1"
        fill={colour}
      />
      <rect class="cars-racer__stripe" x="-3.6" y="-0.45" width="6" height="0.9" rx="0.45" />
      <circle class="cars-racer__nose" cx="3.2" cy="0" r="0.7" />
      <circle class="cars-racer__driver" cx="-0.6" cy="0" r="1.15" />
    </g>
  );
}
