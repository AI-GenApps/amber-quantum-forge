import type { GestureSink, Seat } from "@web-games/two-player-core";
import {
  type GatorAction,
  type GatorView,
  POINTS_TO_WIN,
  TABLE_HEIGHT,
  TABLE_WIDTH,
} from "@web-games/two-player-core/games/70-gobble-gators";
import { useEffect, useMemo, useRef } from "preact/hooks";
import type { SeatProps } from "../../catalog";
import { fill } from "../../i18n";
import { useSeatSink } from "../../input";
import { GameHint, GameScore } from "../../layout";
import { opponentName } from "../../shell/seats";
import { playText } from "../messages/play";
import { BallGlyph, Gator } from "./art";
import { ballRadiusPx, pickBall, poolLayout, stretch, toPixel } from "./layout";
import { text } from "./messages";
import "./gators.css";

/** A ball this old is about to vanish: it blinks (or just dims, with reduced motion). */
const FADING_AGE = 420;

const other = (seat: Seat): Seat => (seat === "p1" ? "p2" : "p1");

const caption = ({ view, phase, mode, isBot, seat }: SeatProps<GatorView, GatorAction>): string => {
  if (phase === "countdown") return playText.getReady;
  if (view.scores[seat] >= POINTS_TO_WIN) return text.fullTummy;
  if (view.scores[other(seat)] >= POINTS_TO_WIN)
    return fill(text.isFull, { name: opponentName(mode, seat) });
  return isBot ? text.botGobbles : text.tapColour;
};

/** Sound, buzz and sparks for what this seat's gator just ate. */
const useFeedback = (
  { seat, view, feel }: Pick<SeatProps<GatorView, GatorAction>, "seat" | "view" | "feel">,
  layout?: ReturnType<typeof poolLayout>,
): void => {
  const last = useRef(view.flashes[seat]);
  useEffect(() => {
    const flash = view.flashes[seat];
    const before = last.current;
    last.current = flash;
    if (flash === null || (before !== null && flash.age >= before.age)) return;
    const at = layout ? toPixel(layout, flash) : flash;
    feel.emit(flash.value > 0 ? "score" : "miss", { seat, x: at.x, y: at.y });
  }, [view.flashes, seat, feel, layout]);
};

/** One seat of Gobble Gators: its half of the pool, its gator and the balls, drawn upright. */
export function GatorSeat(props: SeatProps<GatorView, GatorAction>) {
  const { seat, view, submit, isBot, size, feel, reducedMotion } = props;
  const online = props.online === true;
  const layout = useMemo(() => poolLayout(size, online), [size, online]);
  const latest = useRef(view);
  latest.current = view;

  const sink = useMemo<GestureSink | null>(
    () =>
      isBot
        ? null
        : {
            // One finger is enough; a second finger reads as a second tap that the neck blocks.
            down: (_id, point) => {
              if (online && point.y < layout.centre) return;
              const ball = pickBall(layout, latest.current, point);
              if (submit({ type: "tap", ball }) && ball !== null) {
                feel.emit("tap", { seat, x: point.x, y: point.y });
              }
            },
            move: () => undefined,
            up: () => undefined,
            cancel: () => undefined,
          },
    [isBot, submit, layout, feel, seat, online],
  );
  useSeatSink(sink);
  useFeedback(props, online ? layout : undefined);

  const neck = view.necks[seat];
  const radius = ballRadiusPx(layout);
  const flash = view.flashes[seat];
  const actor = (who: Seat) => {
    const local = who === seat;
    const neck = view.necks[who];
    const flash = view.flashes[who];
    const home = online
      ? { x: TABLE_WIDTH / 2, y: TABLE_HEIGHT + 52 }
      : { x: size.width / 2, y: layout.bottom + 4 };
    const mouth = { x: home.x, y: home.y - 14 };
    const prey =
      neck.phase === "out" ? view.balls.find((b) => b.claimed && b.inMyHalf === local) : null;
    const target = prey ?? flash;
    const aim = !target
      ? mouth
      : !online
        ? toPixel(layout, target)
        : local
          ? target
          : { x: TABLE_WIDTH - target.x, y: TABLE_HEIGHT - target.y };
    const amount = reducedMotion
      ? neck.phase === "idle"
        ? 0
        : 1
      : stretch(neck.phase, neck.cooldown);
    const head = {
      x: mouth.x + (aim.x - mouth.x) * amount,
      y: mouth.y + (aim.y - mouth.y) * amount,
    };
    const body = (
      <Gator home={home} head={head} seat={who} open={amount > 0.7} busy={neck.phase !== "idle"} />
    );
    if (!online) return body;
    return (
      <g
        transform={`translate(${layout.left} ${layout.top}) scale(${layout.scale}) ${local ? "" : `rotate(180 ${home.x} ${TABLE_HEIGHT / 2})`}`}
      >
        {body}
      </g>
    );
  };
  const rival = other(seat);

  return (
    <div
      class={`gators gators--${seat}`}
      data-testid={`gators-${seat}`}
      data-score={view.scores[seat]}
      data-neck={neck.phase}
    >
      <svg
        class="gators__svg"
        width={size.width}
        height={size.height}
        viewBox={`0 0 ${size.width} ${size.height}`}
        role="img"
        aria-label={text.pool}
      >
        <rect
          class="gators__pool"
          x={layout.left}
          y={layout.top}
          width={layout.width}
          height={layout.bottom - layout.top}
          rx={26 * layout.scale}
        />
        <rect
          class="gators__tint"
          x={layout.left + 4}
          y={online ? layout.centre : -60}
          width={layout.width - 8}
          height={layout.bottom - (online ? layout.centre : -60) - 4}
          rx={22 * layout.scale}
        />
        {online && (
          <line
            x1={layout.left}
            x2={layout.left + layout.width}
            y1={layout.centre}
            y2={layout.centre}
            stroke="var(--duo-butter)"
            stroke-width="2"
            stroke-dasharray="6 5"
          />
        )}
        {view.balls.map((ball) => {
          const at = toPixel(layout, ball);
          const colour: Seat = ball.mine ? seat : rival;
          return (
            <g
              key={ball.id}
              transform={`translate(${at.x} ${at.y})`}
              data-testid={`ball-${seat}-${ball.id}`}
              data-mine={ball.mine ? "true" : "false"}
              data-half={ball.inMyHalf ? "true" : "false"}
              data-claimed={ball.claimed ? "true" : "false"}
              data-x={at.x}
              data-y={at.y}
            >
              <BallGlyph
                r={radius}
                colour={colour}
                mine={ball.mine}
                claimed={ball.claimed}
                fading={ball.age > FADING_AGE}
              />
            </g>
          );
        })}
        {online && actor(rival)}
        {actor(seat)}
        {flash ? (
          <text
            class={`gators__flash${flash.value < 0 ? " gators__flash--bad" : ""}`}
            x={toPixel(layout, flash).x}
            y={toPixel(layout, flash).y - (reducedMotion ? 0 : flash.age * 0.8)}
            text-anchor="middle"
            data-testid={`gators-flash-${seat}`}
          >
            {flash.value > 0 ? `+${flash.value}` : String(flash.value)}
          </text>
        ) : null}
      </svg>
      <GameScore
        label={playText.points}
        value={view.scores[seat]}
        of={POINTS_TO_WIN}
        data-testid={`gators-score-${seat}`}
      />
      <GameScore
        label={opponentName(props.mode, seat)}
        value={view.scores[rival]}
        corner="right"
        data-testid={`gators-rival-${seat}`}
      />
      <GameHint data-testid={`gators-label-${seat}`}>{caption(props)}</GameHint>
    </div>
  );
}
