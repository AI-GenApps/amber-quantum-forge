import type { GestureSink } from "@web-games/two-player-core";
import {
  flamesAt,
  LAPS,
  SAFE_SPEED,
  STEPS_PER_SECOND,
  TOP_SPEED,
  type TrackAction,
  type TrackView,
} from "@web-games/two-player-core/games/17-track-racers";
import { useEffect, useMemo, useRef } from "preact/hooks";
import type { SeatProps } from "../../catalog";
import { useSeatSink } from "../../input";
import { GameHint, GameScore } from "../../layout";
import { opponentName } from "../../shell/seats";
import { CarArt, RACE, TrackBackdrop } from "./art";
import { carPose, LANE_DRAW, trackLayout } from "./geometry";
import "./trackRacers.css";
import { fill } from "../../i18n";
import { plural } from "../../i18n/format";
import { text } from "./messages";

const ON: TrackAction = { type: "throttle", on: true };
const OFF: TrackAction = { type: "throttle", on: false };

const label = (props: SeatProps<TrackView, TrackAction>): string => {
  const { view, phase, isBot, seat } = props;
  if (view.winner !== null) {
    if (view.winner === "draw") return text.deadHeat;
    return view.winner === seat ? text.first : text.beaten;
  }
  if (phase === "countdown") return isBot ? text.botOnGrid : text.holdToRev;
  if (view.spin > 0) return text.spunOut;
  if (isBot) return text.botDrives;
  return view.throttle ? text.easy : text.holdToRace;
};

const lapOf = (laps: number): number => Math.min(LAPS, laps + 1);

/** The finger on a seat's half is the throttle: down is on, lifted, cancelled or wandered off is off. */
const makeSink = (
  submit: (action: TrackAction) => boolean,
  held: { current: boolean },
  area: { width: number; height: number },
): GestureSink => {
  let active: number | null = null;
  const lift = (id: number): void => {
    if (id !== active) return;
    active = null;
    held.current = false;
    submit(OFF);
  };
  return {
    down(id) {
      // One finger drives; a second finger in the same half is ignored.
      if (active !== null) return;
      active = id;
      held.current = true;
      submit(ON);
    },
    move(id, point) {
      const outside = point.x < 0 || point.y < 0 || point.x > area.width || point.y > area.height;
      if (outside) lift(id);
    },
    up: (id) => lift(id),
    cancel: lift,
  };
};

/** One seat of Track Racers: the loop with both cars, and this seat's lap, speed and heat readouts. */
export function RacerSeat(props: SeatProps<TrackView, TrackAction>) {
  const { seat, view, phase, mode, submit, feel, isBot, size, reducedMotion } = props;
  const layout = useMemo(() => trackLayout(size), [size]);
  const held = useRef(false);
  const sink = useMemo(
    () => (isBot ? null : makeSink(submit, held, { width: size.width, height: size.height })),
    [isBot, submit, size.width, size.height],
  );
  useSeatSink(sink);

  // A finger already down when the lights go out takes the throttle once the race is on.
  useEffect(() => {
    if (!isBot && held.current && !view.throttle && phase === "playing") submit(ON);
  }, [isBot, phase, submit, view.throttle]);

  const rival = seat === "p1" ? "p2" : "p1";
  const own = view.cars[seat];

  // Sound, buzz and sparks for this seat's own car: a lap done, a spin-out.
  const seen = useRef({ laps: 0, spin: 0 });
  useEffect(() => {
    const before = seen.current;
    seen.current = { laps: own.laps, spin: view.spin };
    const at = { seat, x: size.width / 2, y: size.height / 2 };
    if (view.tick === 0) return;
    if (view.spin > 0 && before.spin === 0) feel.emit("hit", at);
    else if (own.laps > before.laps) feel.emit("tap", at);
  }, [feel, own.laps, view.spin, view.tick, seat, size.width, size.height]);
  const state = view.winner === null ? "racing" : view.winner === seat ? "won" : "lost";
  const heatPercent = Math.round(view.heat * 100);
  const hot = flamesAt(own.s, own.speed, SAFE_SPEED);
  const flicker = reducedMotion ? 1 : ((Math.floor(view.tick / 4) % 2) as 0 | 1);
  const barY = size.height - 78;
  const barWidth = Math.max(120, size.width - 120);

  return (
    <div
      class={`racer racer--${seat} racer--${state}`}
      data-testid={`racer-${seat}`}
      data-state={state}
    >
      <svg
        class="racer__svg"
        width={size.width}
        height={size.height}
        viewBox={`0 0 ${size.width} ${size.height}`}
        role="img"
        aria-label={fill(text.lapOf, { lap: lapOf(own.laps), total: LAPS })}
      >
        <g transform={`translate(${layout.cx} ${layout.cy}) scale(${layout.scale})`}>
          <TrackBackdrop />
          {([rival, seat] as const).map((who) => {
            const car = view.cars[who];
            const pose = carPose(car.s, LANE_DRAW[who]);
            return (
              <g
                key={who}
                data-testid={`car-${seat}-${who}`}
                data-s={car.s.toFixed(1)}
                data-laps={car.laps}
                data-speed={car.speed.toFixed(1)}
                transform={`translate(${pose.x.toFixed(2)} ${pose.y.toFixed(2)}) rotate(${pose.heading.toFixed(1)})`}
              >
                <CarArt
                  colour={RACE.seat[who]}
                  flames={flamesAt(car.s, car.speed, SAFE_SPEED)}
                  flicker={flicker}
                  spinning={car.spinning}
                  own={who === seat}
                />
              </g>
            );
          })}
        </g>
        <g transform={`translate(60 ${barY})`}>
          <text class="racer__tag" x={-46} y={9}>
            {text.speed}
          </text>
          <rect class="racer__track" width={barWidth} height={12} rx={6} />
          <rect
            class="racer__speed"
            data-testid={`speed-${seat}`}
            width={(Math.min(own.speed, TOP_SPEED) / TOP_SPEED) * barWidth}
            height={12}
            rx={6}
          />
          <rect
            class="racer__safe"
            x={(SAFE_SPEED / TOP_SPEED) * barWidth - 1}
            y={-3}
            width={2}
            height={18}
          />
          <g transform="translate(0 24)">
            <text class="racer__tag" x={-46} y={9}>
              {text.heat}
            </text>
            <rect class="racer__track" width={barWidth} height={12} rx={6} />
            <rect
              class={hot ? "racer__heat racer__heat--hot" : "racer__heat"}
              data-testid={`heat-${seat}`}
              data-heat={heatPercent}
              width={view.heat * barWidth}
              height={12}
              rx={6}
            />
          </g>
        </g>
      </svg>
      <GameScore label={text.lap} value={lapOf(own.laps)} of={LAPS} data-testid={`lap-${seat}`} />
      <GameScore
        corner="right"
        label={opponentName(mode, seat)}
        value={lapOf(view.cars[rival].laps)}
        of={LAPS}
        data-testid={`rival-lap-${seat}`}
      />
      <GameHint data-testid={`racer-label-${seat}`}>{label(props)}</GameHint>
      <p class="racer__time sr-only" aria-live="off">
        {plural(text.seconds, Math.round(view.tick / STEPS_PER_SECOND))}
      </p>
    </div>
  );
}
