import type { GestureSink, Seat } from "@web-games/two-player-core";
import type { SushiAction, SushiView } from "@web-games/two-player-core/games/42-sushi-snatch";
import { POINTS_TO_WIN } from "@web-games/two-player-core/games/42-sushi-snatch";
import { useEffect, useMemo, useRef } from "preact/hooks";
import type { SeatProps } from "../../catalog";
import { useSeatSink } from "../../input";
import { GameHint, GameScore } from "../../layout";
import { opponentName } from "../../shell/seats";
import { DishGlyph, Tray } from "./art";
import { Chopsticks } from "./Chopsticks";
import { frameAngle, pickDish, reach, ringLayout, ringPoint } from "./layout";
import "./sushi.css";
import { fill } from "../../i18n";
import { text } from "./messages";

const other = (seat: Seat): Seat => (seat === "p1" ? "p2" : "p1");

const caption = ({ view, phase, mode, isBot, seat }: SeatProps<SushiView, SushiAction>): string => {
  if (phase === "countdown") return text.getReady;
  if (view.scores[seat] >= POINTS_TO_WIN) return text.fullPlate;
  if (view.scores[other(seat)] >= POINTS_TO_WIN)
    return fill(text.ateFirst, { name: opponentName(mode, seat) });
  if (view.locks[seat] > 0) return text.wait;
  return isBot ? text.botEats : text.tapFood;
};

/** Sound, buzz and sparks for what this seat just ate or missed. */
const useFeedback = (
  { seat, view, feel }: Pick<SeatProps<SushiView, SushiAction>, "seat" | "view" | "feel">,
  layout: ReturnType<typeof ringLayout>,
): void => {
  const lastFlash = useRef(view.flashes[seat]);
  const lastLock = useRef(view.locks[seat]);
  useEffect(() => {
    const flash = view.flashes[seat];
    const before = lastFlash.current;
    lastFlash.current = flash;
    if (flash === null || (before !== null && flash.age >= before.age)) return;
    const at = ringPoint(layout, seat, flash.angle);
    feel.emit(flash.value > 0 ? "score" : "miss", { seat, x: at.x, y: at.y });
  }, [view.flashes, seat, feel, layout]);
  useEffect(() => {
    const lock = view.locks[seat];
    const before = lastLock.current;
    lastLock.current = lock;
    if (lock > before) feel.emit("miss");
  }, [view.locks, seat, feel]);
};

/** One seat of Sushi Snatch: its half of the turntable, its dishes and its chopsticks, upright. */
export function SushiSeat(props: SeatProps<SushiView, SushiAction>) {
  const { seat, view, submit, isBot, size, reducedMotion } = props;
  const online = props.online === true;
  const layout = useMemo(() => ringLayout(size, online), [size, online]);
  // The touch handler reads the latest view without being rebuilt on every frame.
  const latest = useRef(view);
  latest.current = view;

  const sink = useMemo<GestureSink | null>(
    () =>
      isBot
        ? null
        : {
            // Each finger is its own tap; the seat zone allows two at once.
            down: (_id, point) => {
              if (online && point.y < layout.cy) return;
              submit({ type: "tap", dish: pickDish(layout, latest.current, point) });
            },
            move: () => undefined,
            up: () => undefined,
            cancel: () => undefined,
          },
    [isBot, submit, layout, online],
  );
  useSeatSink(sink);
  useFeedback(props, layout);

  const mine = view.flashes[seat];
  const rest = {
    x: size.width / 2,
    y: online ? layout.cy + layout.radius + 11 : size.height * 0.7,
  };
  const reaching = mine !== null && !reducedMotion;
  const target = reaching ? ringPoint(layout, seat, mine.angle) : null;
  const locked = view.locks[seat] > 0;
  const rival = other(seat);
  const far = view.flashes[rival];

  return (
    <div
      class={`sushi sushi--${seat}${locked ? " sushi--locked" : ""}`}
      data-testid={`sushi-${seat}`}
      data-score={view.scores[seat]}
      data-locked={locked ? "true" : "false"}
    >
      <svg
        class="sushi__svg"
        width={size.width}
        height={size.height}
        viewBox={`0 0 ${size.width} ${size.height}`}
        role="img"
        aria-label={text.turntable}
      >
        <Tray cx={layout.cx} cy={layout.cy} radius={layout.radius} turn={view.rotation} />
        {online && (
          <line
            x1={layout.cx - layout.radius}
            x2={layout.cx + layout.radius}
            y1={layout.cy}
            y2={layout.cy}
            stroke="var(--duo-butter)"
            stroke-width="2"
            stroke-dasharray="6 5"
          />
        )}
        {view.dishes.map((dish) => {
          const at = ringPoint(layout, seat, dish.angle);
          return (
            <g
              key={dish.id}
              class={dish.mine ? "sushi-dish sushi-dish--mine" : "sushi-dish"}
              transform={`translate(${at.x} ${at.y})${online ? ` scale(${Math.min(1, layout.radius / 130)})` : ""}`}
              data-testid={`dish-${seat}-${dish.id}`}
              data-kind={dish.kind}
              data-mine={dish.mine ? "true" : "false"}
              data-x={at.x}
              data-y={at.y}
            >
              <title>{text.dishes[dish.kind]}</title>
              <DishGlyph kind={dish.kind} turn={frameAngle(seat, dish.angle) + 90} />
            </g>
          );
        })}
        {([seat, rival] as const).map((who) => {
          const flash = view.flashes[who];
          if (flash === null) return null;
          const at = ringPoint(layout, seat, flash.angle);
          const rise = reducedMotion ? 0 : flash.age * 0.7;
          return (
            <text
              key={who}
              class={`sushi-flash sushi-flash--${who === seat ? "mine" : "rival"}${flash.value < 0 ? " sushi-flash--bad" : ""}`}
              x={at.x}
              y={at.y - rise}
              text-anchor="middle"
              data-testid={`flash-${seat}-${who}`}
            >
              {flash.value > 0 ? `+${flash.value}` : String(flash.value)}
            </text>
          );
        })}
        {online && (
          <g class={`sushi--${rival}`}>
            <Chopsticks
              rest={{ x: layout.cx, y: layout.cy - layout.radius - 11 }}
              target={far && !reducedMotion ? ringPoint(layout, seat, far.angle) : null}
              amount={far ? reach(far.age) : 0}
              base={{ x: layout.cx, y: -10 }}
              locked={view.locks[rival] > 0}
            />
          </g>
        )}
        <Chopsticks
          rest={rest}
          target={target}
          amount={mine === null ? 0 : reach(mine.age)}
          base={{ x: size.width / 2, y: online ? size.height - 40 : size.height + 10 }}
          locked={locked}
        />
        {locked ? (
          <circle class="sushi__lock" cx={layout.cx} cy={layout.cy} r={layout.radius} />
        ) : null}
      </svg>
      <GameScore
        label={text.points}
        value={view.scores[seat]}
        of={POINTS_TO_WIN}
        data-testid={`sushi-score-${seat}`}
      />
      <GameScore
        label={opponentName(props.mode, seat)}
        value={view.scores[rival]}
        corner="right"
        data-testid={`sushi-rival-${seat}`}
      />
      <GameHint data-testid={`sushi-label-${seat}`}>{caption(props)}</GameHint>
    </div>
  );
}
