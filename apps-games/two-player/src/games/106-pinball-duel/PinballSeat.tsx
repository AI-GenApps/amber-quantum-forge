import type { PinballAction, PinballView } from "@web-games/two-player-core/games/106-pinball-duel";
import { useEffect, useMemo, useRef } from "preact/hooks";
import type { SeatProps } from "../../catalog";
import { useSeatSink } from "../../input";
import { Ball, Flipper, Post, Table } from "./art";
import { makeFlipSink } from "./flip";
import {
  captionFor,
  frameFor,
  litFor,
  pipsOf,
  SEAT_COLOUR,
  stripShare,
  type TableFrame,
  toPixel,
} from "./frame";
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

const Pips = ({ points, colour, testId }: { points: number; colour: string; testId: string }) => (
  <span class="pd__pips" data-testid={testId} data-points={points}>
    {pipsOf(points).map((on, i) => (
      <i
        key={i}
        class={on ? "pd__pip pd__pip--on" : "pd__pip"}
        style={on ? { background: colour } : undefined}
      />
    ))}
  </span>
);

/** One seat of Pinball Duel: the whole table upright, this seat's flippers and drain at the bottom. */
export function PinballSeat(props: Props) {
  const { seat, view, phase, isBot, submit, size, reducedMotion } = props;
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
  const caption = captionFor(view, phase, isBot);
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
        aria-label={`Pinball table seen by ${seat === "p1" ? "Red" : "Blue"}: you ${view.points.own} points, rival ${view.points.rival}`}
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
          flip
        </span>
      ))}
      <div class="pd__hud" aria-hidden="true">
        <Pips points={view.points.own} colour={own} testId={`pd-pips-mine-${seat}`} />
        <Pips points={view.points.rival} colour={other} testId={`pd-pips-rival-${seat}`} />
      </div>
      <p class={`pd__caption pd__caption--${caption.tone}`} data-testid={`pd-caption-${seat}`}>
        {caption.text}
      </p>
    </div>
  );
}
