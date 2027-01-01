import type { GestureSink } from "@web-games/two-player-core";
import {
  type FlowView,
  type PushAction,
  TANK_W,
  WAITING_BALLS,
} from "@web-games/two-player-core/games/85-flow-hoops";
import { useEffect, useMemo, useRef, useState } from "preact/hooks";
import type { SeatProps } from "../../catalog";
import { fill } from "../../i18n";
import { useSeatSink } from "../../input";
import { GameHint } from "../../layout";
import { seatText } from "../../shell/messages/seats";
import { sideName, sideText } from "../../shell/seats";
import { Ball, PushButton, Tank } from "./art";
import { text } from "./messages";
import "./flowHoops.css";
import {
  alive,
  captionFor,
  type Fx,
  fxBetween,
  hitSide,
  type Layout,
  layoutFor,
  progressOf,
  SEAT_COLOUR,
} from "./layout";

type Props = SeatProps<FlowView, PushAction>;

/** A tap on a button pushes at once on pointer down; a finger sliding off or holding does nothing more. */
const makeSink = (
  layout: Layout,
  submit: (action: PushAction) => boolean,
  onPush: (at: { x: number; y: number }) => void,
): GestureSink => ({
  down(_id, point) {
    const side = hitSide(layout, point);
    if (side && submit({ type: "push", side })) onPush(point);
  },
  move: () => undefined,
  up: () => undefined,
  cancel: () => undefined,
});

/** The ripples and splashes this seat's tank shows, and a sound and buzz when its own ball scores. */
const useTankFx = ({ seat, view, feel }: Props, layout: Layout): readonly Fx[] => {
  const before = useRef<FlowView | null>(null);
  const [effects, setEffects] = useState<readonly Fx[]>([]);
  useEffect(() => {
    const last = before.current;
    before.current = view;
    if (!last || view.tick < last.tick) {
      setEffects([]);
      return;
    }
    const made = fxBetween(last, view);
    setEffects((now) => {
      const kept = alive(now, view.tick);
      return made.length === 0 && kept.length === now.length ? now : [...kept, ...made];
    });
    if (view.me.count > last.me.count) {
      const hoop = {
        x: layout.tank.x + 50 * layout.tank.scale,
        y: layout.tank.y + 36 * layout.tank.scale,
      };
      feel.emit("score", { seat, ...hoop });
    }
  }, [seat, view, feel, layout]);
  return effects;
};

/** One seat of Flow Hoops: its own tank, the rival's small, and two big push buttons. */
export function FlowSeat(props: Props) {
  const { seat, view, phase, mode, isBot, submit, size, feel, reducedMotion } = props;
  const rival = seat === "p1" ? "p2" : "p1";
  const layout = useMemo(() => layoutFor(size), [size]);
  const motion = !reducedMotion;

  const sink = useMemo<GestureSink | null>(
    () =>
      isBot ? null : makeSink(layout, submit, (at) => feel.emit("tap", { seat, x: at.x, y: at.y })),
    [isBot, layout, submit, feel, seat],
  );
  useSeatSink(sink);
  const effects = useTankFx(props, layout);
  const live = alive(effects, view.tick);

  const caption = captionFor(view, phase, isBot);
  const { tank, mini } = layout;
  const direction = view.current > 0 ? text.right : text.left;
  const miniWidth = TANK_W * mini.scale;

  return (
    <div
      class={`fh fh--${seat}`}
      data-testid={`fh-${seat}`}
      data-phase={phase}
      data-tick={view.tick}
      data-count-mine={view.me.count}
      data-count-rival={view.rival.count}
      data-current={view.current}
      data-reduced={reducedMotion ? "true" : "false"}
    >
      <svg
        class="fh__scene"
        width={size.width}
        height={size.height}
        viewBox={`0 0 ${size.width} ${size.height}`}
        role="img"
        aria-label={fill<string>(
          sideName(mode, seat) === seatText.you ? text.yourTank : text.tank,
          {
            side: sideName(mode, seat),
            mine: view.me.count,
            target: view.target,
            name: sideName(mode, rival),
            theirs: view.rival.count,
            direction,
          } as never,
        )}
      >
        <rect class="fh-bed" x="0" y="0" width={size.width} height={size.height} />
        <g transform={`translate(${tank.x} ${tank.y}) scale(${tank.scale})`}>
          <Tank
            tank={view.me}
            current={view.current}
            colour={SEAT_COLOUR[seat]}
            tick={view.tick}
            motion={motion}
            effects={live}
            ids={`${seat}-main`}
            testId={`fh-tank-${seat}`}
          />
        </g>
        <g transform={`translate(${mini.x} ${mini.y}) scale(${mini.scale})`}>
          <Tank
            tank={view.rival}
            current={view.current}
            colour={SEAT_COLOUR[rival]}
            tick={view.tick}
            motion={motion}
            effects={[]}
            ids={`${seat}-mini`}
            testId={`fh-rival-tank-${seat}`}
          />
        </g>
        <rect
          class="fh-shelf"
          x={tank.x}
          y={layout.shelfY - 8}
          width={TANK_W * tank.scale}
          height="16"
          rx="8"
        />
        <g class="fh-shelf-ball" data-testid={`fh-shelf-${seat}`}>
          {Array.from({ length: WAITING_BALLS }, (_, i) => (
            <Ball
              key={i}
              x={size.width / 2 + (i - (WAITING_BALLS - 1) / 2) * 22}
              y={layout.shelfY}
              r={5.5}
              colour={SEAT_COLOUR[seat]}
            />
          ))}
        </g>
        {(["left", "right"] as const).map((side) => (
          <PushButton
            key={side}
            side={side}
            disc={layout.buttons[side]}
            colour={SEAT_COLOUR[seat]}
            down={view.me.cooldown[side] > 0}
            testId={`fh-btn-${side}-${seat}`}
          />
        ))}
      </svg>
      <p
        class="duo-hud duo-hud--score duo-hud--left fh__count"
        data-testid={`fh-count-${seat}`}
        data-label={sideText(mode, seat, text.yourBalls, text.balls)}
        aria-hidden="true"
      >
        <strong
          class="duo-hud__value"
          style={{ color: seat === "p1" ? "var(--duo-red)" : "var(--duo-blue)" }}
        >
          {view.me.count}
        </strong>
        <span class="duo-hud__label">/ {view.target}</span>
      </p>
      <span class="fh__bar" aria-hidden="true" data-testid={`fh-bar-${seat}`}>
        <i
          style={{
            width: `${progressOf(view.me.count, view.target) * 100}%`,
            background: SEAT_COLOUR[seat],
          }}
        />
      </span>
      <p
        class="duo-hud duo-hud--score fh__rival"
        data-testid={`fh-rival-count-${seat}`}
        style={{ right: `${Math.round(miniWidth + 24)}px` }}
        aria-hidden="true"
      >
        <strong
          class="duo-hud__value"
          style={{ color: rival === "p1" ? "var(--duo-red)" : "var(--duo-blue)" }}
        >
          {view.rival.count}
        </strong>
        <span class="duo-hud__label">/ {view.target}</span>
      </p>
      <GameHint class={`fh__caption--${caption.tone}`} data-testid={`fh-caption-${seat}`}>
        {caption.text}
      </GameHint>
    </div>
  );
}
