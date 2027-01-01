import { createJoystick, type GestureSink, type Point } from "@web-games/two-player-core";
import type { SplatAction, SplatView } from "@web-games/two-player-core/games/76-splat-race";
import { BOARD_H, BOARD_W } from "@web-games/two-player-core/games/76-splat-race";
import { useMemo, useState } from "preact/hooks";
import type { SeatProps } from "../../catalog";
import { fill } from "../../i18n";
import { useSeatSink } from "../../input";
import { GameHint } from "../../layout";
import { boardViewer, opponentName, sideText } from "../../shell/seats";
import { playText } from "../messages/play";
import { FINAL_STEPS, frameFor, paintPaths, percent, secondsOf, toSeatFrame } from "./board";
import { text } from "./messages";
import { EdgeMarker, Roller, Splat } from "./Roller";
import "./splatRace.css";

const SEAT_COLOUR = { p1: "#FF6B57", p2: "#4F9DFF" } as const;
/** Pixels of drag for full speed, as the rules say. */
const STICK_RADIUS = 56;

/** Height kept under the board for the hint. */
const HINT_ROOM = 40;

/** Steers the roller with a floating stick; one finger per seat, a second finger is ignored. */
const makeSink = (
  submit: (action: SplatAction) => boolean,
  onPlant: (at: Point | null, point: Point) => void,
): GestureSink => {
  const stick = createJoystick({ radius: STICK_RADIUS });
  let last = { x: 0, y: 0 };
  const send = (force: boolean): void => {
    const value = stick.value();
    const x = Math.round(value.x * 100) / 100;
    const y = Math.round(value.y * 100) / 100;
    if (!force && x === last.x && y === last.y) return;
    last = { x, y };
    submit({ type: "stick", x, y });
  };
  const lift = (id: number): void => {
    if (stick.pointerId() !== id) return;
    stick.up(id, { x: 0, y: 0 }, 0);
    onPlant(null, { x: 0, y: 0 });
    send(true);
  };
  return {
    down(id, point, time) {
      if (stick.pointerId() !== null) return;
      stick.down(id, point, time);
      onPlant(point, point);
      send(true);
    },
    move(id, point, time) {
      if (stick.pointerId() !== id) return;
      stick.move(id, point, time);
      send(false);
    },
    up: (id) => lift(id),
    cancel: lift,
  };
};

/** One seat of Splat Race: its end of the shared board, upright, with a floating stick. */
export function SplatSeat(props: SeatProps<SplatView, SplatAction>) {
  const { seat, view, phase, mode, submit, feel, isBot, size, reducedMotion } = props;
  const rival = seat === "p1" ? "p2" : "p1";
  const [origin, setOrigin] = useState<Point | null>(null);

  const sink = useMemo<GestureSink | null>(
    () =>
      isBot
        ? null
        : makeSink(submit, (at, point) => {
            setOrigin(at);
            if (at) feel.emit("tap", { seat, x: point.x, y: point.y });
          }),
    [isBot, submit, feel, seat],
  );
  useSeatSink(sink);

  // The board stops above the hint, so the words never sit on a roller.
  const online = props.online === true;
  const boardHeight = size.height - HINT_ROOM;
  const frame = useMemo(
    () => frameFor({ width: size.width, height: boardHeight }, online),
    [size.width, boardHeight, online],
  );
  const paths = paintPaths(view, seat, frame, !reducedMotion);
  const mine = toSeatFrame(seat, view.rollers[seat]);
  const theirs = toSeatFrame(seat, view.rollers[rival]);
  const final = view.remaining <= FINAL_STEPS || view.done;
  const seconds = secondsOf(view.remaining);
  const share = { mine: percent(view.shares[seat]), rival: percent(view.shares[rival]) };
  const rivalHidden = !online && theirs.y < frame.top + 0.6;
  const winner =
    view.cells[seat] === view.cells[rival]
      ? null
      : view.cells[seat] > view.cells[rival]
        ? seat
        : rival;
  const label = view.done
    ? winner === null
      ? text.drawn
      : sideText(mode, winner, text.youPainted, winner === seat ? text.paintedMine : text.painted)
    : isBot
      ? text.botPaints
      : phase === "countdown"
        ? playText.getReady
        : origin
          ? ""
          : text.drag;
  const centre = { x: BOARD_W / 2, y: frame.top + frame.rows / 2 };

  return (
    <div
      class={`splat splat--${seat}${final ? " splat--final" : ""}`}
      data-testid={`splat-${seat}`}
      data-cells-mine={view.cells[seat]}
      data-cells-rival={view.cells[rival]}
      data-done={view.done ? "true" : "false"}
      data-reduced={reducedMotion ? "true" : "false"}
    >
      <svg
        class="splat__board"
        width={size.width}
        height={boardHeight}
        viewBox={frame.viewBox}
        preserveAspectRatio={online ? "xMidYMid meet" : "xMidYMax meet"}
        role="img"
        aria-label={fill(text.board, {
          viewer: boardViewer(seat, props.online),
          mine: share.mine,
          theirs: share.rival,
          name: opponentName(mode, seat),
        })}
      >
        <rect class="splat__cream" x="0" y="0" width={BOARD_W} height={BOARD_H} rx="1.2" />
        <path
          class="splat-paint splat-paint--p1"
          data-testid={`splat-paint-p1-${seat}`}
          d={paths.p1}
        />
        <path
          class="splat-paint splat-paint--p2"
          data-testid={`splat-paint-p2-${seat}`}
          d={paths.p2}
        />
        <path class="splat-paint splat-paint--p1 splat-paint--fresh" d={paths.p1Fresh} />
        <path class="splat-paint splat-paint--p2 splat-paint--fresh" d={paths.p2Fresh} />
        <text
          class="splat__digits"
          data-testid={`splat-digits-${seat}`}
          x={centre.x}
          y={centre.y + 3.4}
          text-anchor="middle"
        >
          {view.done ? "" : seconds}
        </text>
        <rect class="splat__edge" x="0" y="0" width={BOARD_W} height={BOARD_H} rx="1.2" />
        <Roller
          testId={`splat-roller-rival-${seat}`}
          x={theirs.x}
          y={theirs.y}
          colour={SEAT_COLOUR[rival]}
          handle={-1}
          board={view.rollers[rival]}
        />
        <Roller
          testId={`splat-roller-me-${seat}`}
          x={mine.x}
          y={mine.y}
          colour={SEAT_COLOUR[seat]}
          handle={1}
          board={view.rollers[seat]}
        />
        {rivalHidden ? (
          <EdgeMarker
            testId={`splat-marker-${seat}`}
            x={Math.max(1.5, Math.min(BOARD_W - 1.5, theirs.x))}
            y={frame.top + 1.4}
            colour={SEAT_COLOUR[rival]}
          />
        ) : null}
        {view.done ? <Splat x={centre.x} y={centre.y} /> : null}
      </svg>
      {origin ? (
        <svg class="splat__stick" width={size.width} height={size.height} aria-hidden="true">
          <circle class="splat-stick__base" cx={origin.x} cy={origin.y} r={STICK_RADIUS} />
          <circle
            class="splat-stick__knob"
            data-testid={`splat-knob-${seat}`}
            cx={origin.x + view.stick.x * STICK_RADIUS}
            cy={origin.y + view.stick.y * STICK_RADIUS}
            r="17"
            style={{ fill: SEAT_COLOUR[seat] }}
          />
        </svg>
      ) : null}
      {final ? (
        <div
          class="splat__bars"
          style={online ? { top: "auto", bottom: "6px" } : undefined}
          data-testid={`splat-bars-${seat}`}
          aria-hidden="true"
        >
          <span
            class="splat__bar splat__bar--mine"
            style={{ width: `${share.mine}%`, background: SEAT_COLOUR[seat] }}
          >
            {share.mine}%
          </span>
          <span
            class="splat__bar splat__bar--rival"
            style={{ width: `${share.rival}%`, background: SEAT_COLOUR[rival] }}
          >
            {share.rival}%
          </span>
        </div>
      ) : null}
      <GameHint class="splat__label" data-testid={`splat-label-${seat}`}>
        {online && final ? "" : label}
      </GameHint>
    </div>
  );
}
