import type { SoccerAction, SoccerView } from "@web-games/two-player-core/games/108-mini-soccer";
import { PITCH_HEIGHT, PITCH_WIDTH } from "@web-games/two-player-core/games/108-mini-soccer";
import { useEffect, useMemo, useRef, useState } from "preact/hooks";
import type { SeatProps } from "../../catalog";
import { fill } from "../../i18n";
import { useSeatSink } from "../../input";
import { boardViewer, sideName } from "../../shell/seats";
import { Ball, Pitch, Player } from "./art";
import { text } from "./messages";
import "./soccer.css";
import {
  captionFor,
  clockText,
  frameFor,
  headingOf,
  KEEPER_COLOUR,
  type PitchFrame,
  SEAT_COLOUR,
  STICK_RADIUS,
  toPixel,
} from "./frame";
import { makeSoccerSink, type SoccerSink, type StickDraw } from "./stick";

type Props = SeatProps<SoccerView, SoccerAction>;

/** Remembers which way a player last moved, so a still player keeps facing where it was going. */
const useHeading = (vx: number, vy: number, start: number): number => {
  const last = useRef(start);
  last.current = headingOf(vx, vy, last.current);
  return last.current;
};

/** Sound and sparks: seat 1 reports the kicks and whistle; each seat reports its own goals. */
const useSoccerFeel = ({ seat, view, feel }: Props, frame: PitchFrame): void => {
  const before = useRef<SoccerView | null>(null);
  useEffect(() => {
    const last = before.current;
    before.current = view;
    if (!last || view.tick < last.tick) return;
    const at = { seat, ...toPixel(frame, last.ball) };
    if (view.goals.own > last.goals.own) feel.emit("score", at);
    else if (view.goals.rival > last.goals.rival) feel.emit("miss", at);
    if (seat !== "p1") return;
    const here = { seat, ...toPixel(frame, view.ball) };
    if (view.events.includes("kick")) feel.emit("tap", here);
    if (view.events.includes("whistle")) feel.emit("go", here);
  }, [seat, view, feel, frame]);
};

/** The least grass either side of the pitch, in pixels, that holds the side column. */
const SIDE_MARGIN = 72;

const Goals = ({ goals, colour, testId }: { goals: number; colour: string; testId: string }) => (
  <span class="sc__goals" data-testid={testId} data-goals={goals}>
    <i class="sc__dot" style={{ background: colour }} />
    {goals}
  </span>
);

/** One seat of Mini Soccer: the whole pitch upright, this seat's goal at the bottom. */
export function SoccerSeat(props: Props) {
  const { seat, view, phase, mode, isBot, submit, size, reducedMotion } = props;
  const rival = seat === "p1" ? "p2" : "p1";
  const frame = useMemo(() => frameFor(size, props.online === true), [size, props.online]);
  const [draw, setDraw] = useState<StickDraw | null>(null);

  const held = useRef<SoccerSink | null>(null);
  const sink = useMemo(() => {
    if (isBot) {
      held.current = null;
      return null;
    }
    const made = makeSoccerSink(submit, seat, setDraw);
    held.current = made;
    return made.sink;
  }, [isBot, submit, seat]);
  useSeatSink(sink);
  // A thumb still down when the countdown ends keeps steering.
  useEffect(() => {
    if (phase === "playing") held.current?.replay();
  }, [phase]);
  useSoccerFeel(props, frame);

  const ownHeading = useHeading(view.own.field.vx, view.own.field.vy, -Math.PI / 2);
  const rivalHeading = useHeading(view.rival.field.vx, view.rival.field.vy, Math.PI / 2);
  const motion = !reducedMotion;
  const caption = captionFor(view, phase, isBot, mode, seat);
  const margin = Math.max(0, (size.width - PITCH_WIDTH * frame.scale) / 2);
  // With grass to spare either side of the pitch the clock, score and caption sit there, clear of the goals.
  const side = margin >= SIDE_MARGIN && (props.online !== true || size.width >= size.height);
  const turn = motion ? (view.ball.x + view.ball.y) * 16 : 0;

  return (
    <div
      class={`sc sc--${seat}${side ? " sc--side" : ""}`}
      style={{ "--sc-margin": `${Math.floor(margin)}px` }}
      data-testid={`sc-${seat}`}
      data-phase={phase}
      data-tick={view.tick}
      data-goals-mine={view.goals.own}
      data-goals-rival={view.goals.rival}
      data-reduced={reducedMotion ? "true" : "false"}
    >
      <svg
        class="sc__pitch"
        width={size.width}
        height={size.height}
        viewBox={frame.viewBox}
        preserveAspectRatio="xMidYMid meet"
        role="img"
        aria-label={fill(text.pitch, {
          viewer: boardViewer(seat, props.online),
          me: sideName(mode, seat),
          mine: view.goals.own,
          them: sideName(mode, rival),
          theirs: view.goals.rival,
          time: clockText(view.timeLeft),
        })}
      >
        <Pitch frame={frame} />
        {view.paused ? (
          <rect
            class="sc-flash"
            data-testid={`sc-flash-${seat}`}
            x="0"
            y="0"
            width={PITCH_WIDTH}
            height={PITCH_HEIGHT}
          />
        ) : null}
        <Player
          at={view.rival.keeper}
          colour={KEEPER_COLOUR[rival]}
          heading={Math.PI / 2}
          keeper
          testId={`sc-keeper-rival-${seat}`}
        />
        <Player
          at={view.own.keeper}
          colour={KEEPER_COLOUR[seat]}
          heading={-Math.PI / 2}
          keeper
          testId={`sc-keeper-own-${seat}`}
        />
        <Player
          at={view.rival.field}
          colour={SEAT_COLOUR[rival]}
          heading={rivalHeading}
          keeper={false}
          testId={`sc-player-rival-${seat}`}
        />
        <Player
          at={view.own.field}
          colour={SEAT_COLOUR[seat]}
          heading={ownHeading}
          keeper={false}
          testId={`sc-player-own-${seat}`}
        />
        <Ball x={view.ball.x} y={view.ball.y} turn={turn} testId={`sc-ball-${seat}`} />
      </svg>
      {draw ? (
        <svg class="sc__stick" width={size.width} height={size.height} aria-hidden="true">
          <circle class="sc-stick__base" cx={draw.origin.x} cy={draw.origin.y} r={STICK_RADIUS} />
          <circle
            class="sc-stick__knob"
            data-testid={`sc-knob-${seat}`}
            cx={draw.origin.x + draw.tilt.x * STICK_RADIUS}
            cy={draw.origin.y + draw.tilt.y * STICK_RADIUS}
            r="14"
            style={{ fill: SEAT_COLOUR[seat] }}
          />
        </svg>
      ) : null}
      <p
        class={`duo-hud duo-hud--score duo-hud--left sc__clock${view.overtime ? " sc__clock--golden" : ""}`}
        data-testid={`sc-clock-${seat}`}
        aria-hidden="true"
      >
        {view.overtime ? text.goldenGoal : clockText(view.timeLeft)}
      </p>
      <p class="duo-hud duo-hud--score duo-hud--right sc__score" aria-hidden="true">
        <span class="duo-hud__label">{text.goals}</span>
        <Goals goals={view.goals.own} colour={SEAT_COLOUR[seat]} testId={`sc-goals-mine-${seat}`} />
        <Goals
          goals={view.goals.rival}
          colour={SEAT_COLOUR[rival]}
          testId={`sc-goals-rival-${seat}`}
        />
      </p>
      <p
        class={`duo-hud duo-hud--hint sc__caption sc__caption--${caption.tone}`}
        data-testid={`sc-caption-${seat}`}
      >
        {caption.text}
      </p>
    </div>
  );
}
