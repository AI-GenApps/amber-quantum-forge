import type { GestureSink } from "@web-games/two-player-core";
import {
  HEIGHT,
  PADDLE_Y,
  type RallyAction,
  type RallyView,
  WIDTH,
} from "@web-games/two-player-core/games/101-brick-rally";
import { useEffect, useMemo, useRef } from "preact/hooks";
import type { SeatProps } from "../../catalog";
import { fill } from "../../i18n";
import { useSeatSink } from "../../input";
import { GameHint, GameScore } from "../../layout";
import { boardViewer, sideName, sideText } from "../../shell/seats";
import { playText } from "../messages/play";
import { type CourtFrame, frameFor, nearestToEnd, SEAT_COLOUR, toCourtX, toPixel } from "./field";
import { text } from "./messages";
import { Ball, BrickShape, Court, Paddle } from "./RallyArt";
import "./rally.css";

interface Drag {
  readonly sink: GestureSink;
  /** The paddle target of the finger that is down, or null; sent again when play starts. */
  held(): number | null;
}

/** One finger per seat drags the paddle: its x is the target, lifting stops the paddle. */
const makeDrag = (frame: () => CourtFrame, submit: (action: RallyAction) => boolean): Drag => {
  let active: number | null = null;
  let target: number | null = null;
  const send = (pixelX: number): void => {
    target = toCourtX(frame(), pixelX);
    submit({ type: "move", x: target });
  };
  const lift = (id: number): void => {
    if (id !== active) return;
    active = null;
    target = null;
    submit({ type: "release" });
  };
  return {
    held: () => target,
    sink: {
      down(id, point) {
        // A second finger in the same half waits.
        if (active !== null) return;
        active = id;
        send(point.x);
      },
      move(id, point) {
        if (id === active) send(point.x);
      },
      up: lift,
      cancel: lift,
    },
  };
};

/** Sound, buzz and sparks for what changed since the last view; the first seat reports for both. */
const useRallyFeel = (
  { seat, view, feel }: Pick<SeatProps<RallyView, RallyAction>, "seat" | "view" | "feel">,
  frame: CourtFrame,
  reported: boolean,
): void => {
  const before = useRef<RallyView | null>(null);
  useEffect(() => {
    const last = before.current;
    before.current = view;
    if (!reported || !last || view.tick < last.tick) return;
    const ball = nearestToEnd(view.balls);
    const at = { seat, ...toPixel(frame, ball ?? { x: 50, y: HEIGHT / 2 }) };
    if (view.points.own > last.points.own) feel.emit("score", at);
    else if (view.points.rival > last.points.rival) feel.emit("miss", at);
    else if (view.events.includes("paddle")) feel.emit("tap", at);
    else if (view.events.includes("brick") || view.events.includes("crack")) feel.emit("hit", at);
  }, [seat, view, feel, frame, reported]);
};

/** One seat of Brick Rally: the whole court upright, this seat's paddle along the bottom. */
export function RallySeat(props: SeatProps<RallyView, RallyAction>) {
  const { seat, view, phase, mode, isBot, submit, size, feel, reducedMotion } = props;
  const rival = seat === "p1" ? "p2" : "p1";
  const frame = useMemo(() => frameFor(size), [size]);
  const latest = useRef(frame);
  latest.current = frame;

  const drag = useMemo(
    () => (isBot ? null : makeDrag(() => latest.current, submit)),
    [isBot, submit],
  );
  useSeatSink(drag?.sink ?? null);
  // A finger still down when the countdown ends keeps the paddle under it.
  useEffect(() => {
    const target = drag?.held();
    if (phase === "playing" && target != null) submit({ type: "move", x: target });
  }, [phase, drag, submit]);
  // Both seats report for themselves only; seat 1 reports the shared events once.
  useRallyFeel({ seat, view, feel }, frame, seat === "p1");

  const motion = !reducedMotion;
  const label = isBot
    ? playText.botPlays
    : phase === "countdown"
      ? playText.getReady
      : view.own.held
        ? ""
        : text.drag;

  return (
    <div
      class={`rally rally--${seat}`}
      data-testid={`rally-${seat}`}
      data-phase={phase}
      data-tick={view.tick}
      data-points-own={view.points.own}
      data-points-rival={view.points.rival}
      data-reduced={reducedMotion ? "true" : "false"}
      style={{
        "--duo-side": `${Math.max(62, Math.floor((size.width - WIDTH * frame.scale) / 2))}px`,
      }}
    >
      <svg
        class="rally__court"
        width={size.width}
        height={size.height}
        viewBox={frame.viewBox}
        preserveAspectRatio="xMidYMid meet"
        role="img"
        aria-label={fill(text.court, {
          viewer: boardViewer(seat, props.online),
          me: sideName(mode, seat),
          mine: view.points.own,
          them: sideName(mode, rival),
          theirs: view.points.rival,
          target: view.target,
        })}
      >
        <rect
          class="rally__outside"
          x={frame.left}
          y={frame.top}
          width={frame.wide}
          height={frame.high}
        />
        <Court own={SEAT_COLOUR[seat]} rival={SEAT_COLOUR[rival]} />
        {view.bricks
          .filter((brick) => brick.hits > 0)
          .map((brick, index) => (
            <BrickShape
              key={`${brick.x}-${brick.y}`}
              brick={brick}
              index={index}
              testId={`rally-brick-${index}-${seat}`}
            />
          ))}
        <Paddle
          x={view.rival.x}
          y={HEIGHT - PADDLE_Y}
          colour={SEAT_COLOUR[rival]}
          held={false}
          testId={`rally-paddle-rival-${seat}`}
        />
        <Paddle
          x={view.own.x}
          y={PADDLE_Y}
          colour={SEAT_COLOUR[seat]}
          held={view.own.held}
          testId={`rally-paddle-own-${seat}`}
        />
        {view.balls.map((ball, index) => (
          <Ball key={index} ball={ball} trail={motion} testId={`rally-ball-${index}-${seat}`} />
        ))}
      </svg>
      <GameScore
        label={sideText(mode, seat, playText.yourPoints, playText.theirPoints)}
        value={view.points.own}
        of={view.target}
        class="duo-hud--side"
        data-testid={`rally-score-mine-${seat}`}
        style={{ borderBottom: `3px solid ${SEAT_COLOUR[seat]}` }}
      />
      <GameScore
        corner="right"
        class="duo-hud--side"
        label={sideText(mode, rival, playText.yourPoints, playText.theirPoints)}
        value={view.points.rival}
        of={view.target}
        data-testid={`rally-score-rival-${seat}`}
        style={{ borderBottom: `3px solid ${SEAT_COLOUR[rival]}` }}
      />
      <GameHint class="duo-hud--side duo-hud--right" data-testid={`rally-label-${seat}`}>
        {label}
      </GameHint>
    </div>
  );
}
