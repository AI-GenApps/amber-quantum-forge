import {
  type CarAction,
  LAPS,
  type RaceView,
} from "@web-games/two-player-core/games/39-circuit-cars";
import { useEffect, useMemo, useRef, useState } from "preact/hooks";
import type { SeatProps } from "../../catalog";
import { useSeatSink } from "../../input";
import { GameHint, GameScore } from "../../layout";
import { boardViewer, opponentName, sideName } from "../../shell/seats";
import { frameFor, placeWord, rivalOf, SEAT_COLOUR, STICK_RADIUS, toPixel } from "./field";
import { Racer } from "./Racer";
import { type CarSink, makeCarSink, type StickDraw } from "./stick";
import { TrackArt } from "./TrackArt";
import "./cars.css";
import { fill } from "../../i18n";
import { sideText } from "../../shell/seats";
import { text } from "./messages";

/** A car that sheds more than this share of its speed in one frame has hit something (a barrier costs 20%). */
const BUMP = 0.12;

/** Sound and sparks for this seat's own car: a lap done, a hit on the barrier or the other car. */
const useCarFeel = ({
  seat,
  view,
  feel,
  size,
}: Pick<SeatProps<RaceView, CarAction>, "seat" | "view" | "feel" | "size">): void => {
  const before = useRef<RaceView | null>(null);
  useEffect(() => {
    const last = before.current;
    before.current = view;
    if (!last || view.tick <= last.tick || view.tick - last.tick > 3) return;
    const at = { seat, ...toPixel(frameFor(size), view.me) };
    if (view.me.lap > last.me.lap && view.result === null) feel.emit("score", at);
    else if (last.me.speed > 8 && view.me.speed < last.me.speed * (1 - BUMP)) feel.emit("hit", at);
  }, [seat, view, feel, size]);
};

const labelOf = (
  view: RaceView,
  phase: string,
  isBot: boolean,
  drawing: boolean,
  mode: SeatProps<RaceView>["mode"],
): string => {
  if (isBot) return text.botDrives;
  if (view.result !== null)
    return view.result === "draw"
      ? text.deadHeat
      : sideText(mode, view.result, text.youWinRace, text.winsRace);
  if (phase === "countdown") return text.getReady;
  return drawing ? "" : text.drag;
};

/** One seat of Circuit Cars: the whole circuit upright, this seat's car drawn with its own colour. */
export function CarSeat(props: SeatProps<RaceView, CarAction>) {
  const { seat, view, phase, mode, isBot, submit, size, reducedMotion } = props;
  const rival = rivalOf(seat);
  const frame = useMemo(() => frameFor(size), [size]);
  const [draw, setDraw] = useState<StickDraw | null>(null);

  const held = useRef<CarSink | null>(null);
  const sink = useMemo(() => {
    if (isBot) {
      held.current = null;
      return null;
    }
    const made = makeCarSink(submit, setDraw);
    held.current = made;
    return made.sink;
  }, [isBot, submit]);
  useSeatSink(sink);
  // A thumb still down when the countdown ends keeps steering.
  useEffect(() => {
    if (phase === "playing") held.current?.replay();
  }, [phase]);
  useCarFeel(props);

  return (
    <div
      class={`cars cars--${seat}`}
      data-testid={`cars-${seat}`}
      data-phase={phase}
      data-tick={view.tick}
      data-place={view.place}
      data-result={view.result ?? ""}
      data-reduced={reducedMotion ? "true" : "false"}
    >
      <svg
        class="cars__world"
        width={size.width}
        height={size.height}
        viewBox={frame.viewBox}
        preserveAspectRatio="xMidYMid slice"
        role="img"
        aria-label={fill(text.circuit, {
          viewer: boardViewer(seat, props.online),
          name: sideName(mode, seat),
          lap: view.me.lap,
          total: LAPS,
          place: placeWord(view.place),
        })}
      >
        <TrackArt seat={seat} />
        <Racer
          car={view.rival}
          colour={SEAT_COLOUR[rival]}
          testId={`cars-rival-${seat}`}
          dust={!reducedMotion}
        />
        <Racer
          car={view.me}
          colour={SEAT_COLOUR[seat]}
          testId={`cars-me-${seat}`}
          dust={!reducedMotion}
        />
      </svg>
      {draw ? (
        <svg class="cars__stick" width={size.width} height={size.height} aria-hidden="true">
          <g data-testid={`cars-stick-${seat}`} data-tx={draw.tilt.x} data-ty={draw.tilt.y}>
            <circle
              class="cars-stick__base"
              cx={draw.origin.x}
              cy={draw.origin.y}
              r={STICK_RADIUS}
            />
            <circle
              class="cars-stick__knob"
              cx={draw.origin.x + draw.tilt.x * STICK_RADIUS}
              cy={draw.origin.y + draw.tilt.y * STICK_RADIUS}
              r="14"
              style={{ fill: SEAT_COLOUR[seat] }}
            />
          </g>
        </svg>
      ) : null}
      <p
        class={`duo-hud duo-hud--prompt cars-pill cars-pill--place cars-pill--p${view.place}`}
        data-testid={`cars-place-${seat}`}
      >
        {placeWord(view.place)}
      </p>
      <p
        class="duo-hud duo-hud--score duo-hud--left"
        data-testid={`cars-lap-${seat}`}
        data-lap={view.me.lap}
      >
        {fill(text.lap, { lap: view.me.lap, total: LAPS })}
      </p>
      <GameScore
        corner="right"
        class="cars-pill--rival"
        label={fill(text.rivalLap, { name: opponentName(mode, seat) })}
        value={view.rival.lap}
        of={LAPS}
        data-testid={`cars-rival-lap-${seat}`}
        style={{ border: `2px solid ${SEAT_COLOUR[rival]}` }}
      />
      <GameHint data-testid={`cars-label-${seat}`}>
        {labelOf(view, phase, isBot, draw !== null, mode)}
      </GameHint>
    </div>
  );
}
