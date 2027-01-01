import {
  type PinballAction,
  type PinballView,
  TARGET_POINTS,
} from "@web-games/two-player-core/games/106-pinball-duel";
import { useEffect, useMemo, useRef } from "preact/hooks";
import type { SeatProps } from "../../catalog";
import { fill } from "../../i18n";
import { useSeatSink } from "../../input";
import { GameHint, GameScore } from "../../layout";
import { boardViewer, sideName, sideText } from "../../shell/seats";
import { playText } from "../messages/play";
import { Ball, Flipper, Post, Table } from "./art";
import { makeFlipSink } from "./flip";
import {
  captionFor,
  frameFor,
  litFor,
  SEAT_COLOUR,
  stripShare,
  type TableFrame,
  toPixel,
} from "./frame";
import { text } from "./messages";
import "./pinball.css";

type Props = SeatProps<PinballView, PinballAction>;

const SIDES = ["left", "right"] as const;

/** Sound and sparks: seat 1 reports the shared bumps; each seat reports its own points. */
const usePinballFeel = ({ seat, view, feel }: Props, frame: TableFrame): void => {
  const before = useRef<PinballView | null>(null);
  useEffect(() => {
    const last = before.current;
    before.current = view;
    if (!last || view.tick < last.tick) return;
    const where = toPixel(frame, last.ball);
    if (view.points.own > last.points.own) feel.emit("score", { seat, ...where });
    else if (view.points.rival > last.points.rival) feel.emit("miss", { seat, ...where });
    if (seat !== "p1") return;
    const here = toPixel(frame, view.ball);
    if (view.events.includes("flipper") || view.events.includes("post")) {
      feel.emit("tap", { seat, ...here });
    }
    if (view.events.includes("serve")) feel.emit("go", { seat, ...here });
  }, [seat, view, feel, frame]);
};

const touchPointsNow = (): number =>
  typeof navigator === "undefined" ? 0 : (navigator.maxTouchPoints ?? 0);

/** One seat of Pinball Duel: the whole table upright, this seat's flippers and drain at the bottom. */
export function PinballSeat(props: Props) {
  const { seat, view, phase, mode, isBot, submit, size, reducedMotion } = props;
  const rival = seat === "p1" ? "p2" : "p1";
  const frame = useMemo(() => frameFor(size), [size]);
  const width = useRef(size.width);
  width.current = size.width;
  const strip = useMemo(() => stripShare(touchPointsNow()), []);

  const held = useRef<ReturnType<typeof makeFlipSink> | null>(null);
  const sink = useMemo(() => {
    if (isBot) {
      held.current = null;
      return null;
    }
    const made = makeFlipSink(submit, seat, () => width.current, strip);
    held.current = made;
    return made.sink;
  }, [isBot, submit, seat, strip]);
  useSeatSink(sink);
  // A thumb already down when the countdown ends starts the flipper then.
  useEffect(() => {
    if (phase === "playing") held.current?.replay();
  }, [phase]);
  usePinballFeel(props, frame);

  const motion = !reducedMotion;
  const lit = litFor(view);
  const caption = captionFor(view, phase, isBot, mode, seat);
  const own = SEAT_COLOUR[seat];
  const other = SEAT_COLOUR[rival];

  return (
    <div
      class={`pd pd--${seat}`}
      data-testid={`pd-${seat}`}
      data-phase={phase}
      data-tick={view.tick}
      data-points-mine={view.points.own}
      data-points-rival={view.points.rival}
      data-strip={strip}
      data-reduced={reducedMotion ? "true" : "false"}
    >
      <svg
        class="pd__table"
        width={size.width}
        height={size.height}
        viewBox={frame.viewBox}
        preserveAspectRatio="xMidYMid meet"
        role="img"
        aria-label={fill(text.table, {
          viewer: boardViewer(seat, props.online),
          me: sideName(mode, seat),
          mine: view.points.own,
          them: sideName(mode, rival),
          theirs: view.points.rival,
        })}
      >
        <Table frame={frame} own={own} rival={other} />
        {lit.map((age, i) => (
          <Post key={i} index={i} age={age} testId={`pd-post-${seat}-${i}`} />
        ))}
        {SIDES.map((side) => (
          <Flipper
            key={`r-${side}`}
            at={view.rival[side]}
            colour={other}
            testId={`pd-flipper-rival-${side}-${seat}`}
          />
        ))}
        {SIDES.map((side) => (
          <Flipper
            key={`o-${side}`}
            at={view.own[side]}
            colour={own}
            testId={`pd-flipper-own-${side}-${seat}`}
          />
        ))}
        {view.waiting && motion ? (
          <circle
            class="pd-serve"
            data-testid={`pd-serve-${seat}`}
            cx={view.ball.x}
            cy={view.ball.y}
            r="7"
          />
        ) : null}
        <Ball
          x={view.ball.x}
          y={view.ball.y}
          vx={view.ball.vx}
          vy={view.ball.vy}
          streak={motion}
          testId={`pd-ball-${seat}`}
        />
      </svg>
      {SIDES.map((side) => (
        <span
          key={side}
          class={`pd__pad pd__pad--${side}${view.own[side].down ? " pd__pad--down" : ""}`}
          data-testid={`pd-pad-${side}-${seat}`}
          data-down={view.own[side].down ? "true" : "false"}
          style={{ borderColor: own }}
          aria-hidden="true"
        >
          {text.flip}
        </span>
      ))}
      <GameScore
        label={sideText(mode, seat, playText.yourPoints, playText.theirPoints)}
        value={view.points.own}
        of={TARGET_POINTS}
        data-testid={`pd-pips-mine-${seat}`}
        data-points={view.points.own}
        style={{ borderBottom: `3px solid ${own}` }}
      />
      <GameScore
        corner="right"
        label={sideText(mode, rival, playText.yourPoints, playText.theirPoints)}
        value={view.points.rival}
        of={TARGET_POINTS}
        data-testid={`pd-pips-rival-${seat}`}
        data-points={view.points.rival}
        style={{ borderBottom: `3px solid ${other}` }}
      />
      <GameHint
        class={`duo-hud--side duo-hud--right pd__caption--${caption.tone}`}
        data-testid={`pd-caption-${seat}`}
      >
        {caption.text}
      </GameHint>
    </div>
  );
}
