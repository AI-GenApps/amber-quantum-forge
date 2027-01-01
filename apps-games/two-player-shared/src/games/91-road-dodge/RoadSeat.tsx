import type { GestureSink } from "@web-games/two-player-core";
import type { RoadView, SteerAction } from "@web-games/two-player-core/games/91-road-dodge";
import { useEffect, useMemo, useRef } from "preact/hooks";
import type { SeatProps } from "../../catalog";
import { fill } from "../../i18n";
import { useSeatSink } from "../../input";
import { GameHint, GameScore } from "../../layout";
import { opponentName } from "../../shell/seats";
import { playText } from "../messages/play";
import { text } from "./messages";
import { Car, CrashPuff, PadHints, Row, Scenery, Skid } from "./RoadArt";
import "./roadDodge.css";
import {
  advanceScroll,
  CAR_Y,
  HORIZON,
  labelOf,
  laneX,
  rowY,
  STAGE,
  steerDir,
  timeText,
} from "./road";

const SEAT_COLOUR = { p1: "#FF6B57", p2: "#4F9DFF" } as const;

type Props = SeatProps<RoadView, SteerAction>;

/** One seat of Lane Swerve: its own three-lane road upright, a left pad and a right pad. */
export function RoadSeat(props: Props) {
  const { seat, view, phase, submit, feel, isBot, size, reducedMotion } = props;
  const rival = seat === "p1" ? "p2" : "p1";
  const colour = SEAT_COLOUR[seat];

  // The pad is chosen from where in the seat the finger lands, so the sink reads the newest width.
  const box = useRef(size);
  box.current = size;
  const sink = useMemo<GestureSink | null>(
    () =>
      isBot
        ? null
        : {
            down: (_id, point) => {
              const dir = steerDir(point.x, box.current.width);
              if (submit({ type: "steer", dir }))
                feel.emit("tap", { seat, x: point.x, y: point.y });
            },
            move: () => undefined,
            up: () => undefined,
            cancel: () => undefined,
          },
    [isBot, submit, feel, seat],
  );
  useSeatSink(sink);

  const scroll = useRef({ tick: 0, offset: 0 });
  scroll.current = advanceScroll(scroll.current, view.tick, view.speed, reducedMotion);

  // One crash sound and burst per crash, at the car in the seat frame.
  const wasCrashed = useRef(view.crashed);
  const crashTick = useRef<number | null>(view.crashed ? view.tick : null);
  useEffect(() => {
    if (view.crashed && !wasCrashed.current) {
      crashTick.current = view.tick;
      const scale = Math.min(box.current.width / STAGE.width, box.current.height / STAGE.height);
      feel.emit("hit", {
        seat,
        x: box.current.width / 2 + (laneX(view.lane) - STAGE.width / 2) * scale,
        y: (box.current.height - STAGE.height * scale) / 2 + CAR_Y * scale,
      });
    }
    if (!view.crashed) crashTick.current = null;
    wasCrashed.current = view.crashed;
  }, [view.crashed, view.lane, view.tick, seat, feel]);

  const state =
    view.result === null
      ? "open"
      : view.result === "draw"
        ? "draw"
        : view.result === seat
          ? "won"
          : "lost";
  const label = labelOf(view, seat, phase, isBot, props.mode);
  const carX = laneX(view.lane);
  const since = view.crashed ? Math.max(0, view.tick - (crashTick.current ?? view.tick)) : 0;

  return (
    <div
      class={`rd rd--${seat} rd--${state}${view.crashed ? " rd--crashed" : ""}`}
      data-testid={`road-${seat}`}
      data-state={state}
      data-lane={view.lane}
      data-moving={view.moving ? "true" : "false"}
      data-crashed={view.crashed ? "true" : "false"}
      data-rows={view.rows.length}
      data-time={view.survival[seat]}
      data-reduced={reducedMotion ? "true" : "false"}
    >
      <svg
        class="rd__stage"
        width={size.width}
        height={size.height}
        viewBox={`0 0 ${STAGE.width} ${STAGE.height}`}
        preserveAspectRatio="xMidYMid meet"
        role="img"
        aria-label={fill(text.car, { lane: view.lane + 1, seconds: timeText(view.survival[seat]) })}
      >
        <Scenery offset={scroll.current.offset} />
        {view.rows.map((row) => (
          <Row
            key={row.id}
            id={row.id}
            mask={row.mask}
            y={rowY(row.ticks)}
            fade={Math.min(1, (HORIZON - row.ticks) / 14)}
          />
        ))}
        {view.moving && !reducedMotion ? (
          <Skid from={laneX(view.from)} to={carX} y={CAR_Y} />
        ) : null}
        <Car x={carX} y={CAR_Y} colour={colour} crashed={view.crashed} />
        {view.crashed && !reducedMotion ? <CrashPuff x={carX} y={CAR_Y} since={since} /> : null}
        <PadHints />
      </svg>
      <GameScore
        label={playText.time}
        value={timeText(view.survival[seat])}
        data-testid={`road-time-${seat}`}
      />
      <GameScore
        label={opponentName(props.mode, seat)}
        value={timeText(view.survival[rival])}
        corner="right"
        data-testid={`road-rival-${seat}`}
      />
      <GameHint class={`rd__label rd__label--${label.tone}`} data-testid={`road-label-${seat}`}>
        {label.text}
      </GameHint>
    </div>
  );
}
