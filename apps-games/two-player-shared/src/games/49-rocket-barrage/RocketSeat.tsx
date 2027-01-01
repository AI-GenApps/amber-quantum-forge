import { type GestureSink, otherSeat } from "@web-games/two-player-core";
import {
  type BarrageView,
  COIN_RADIUS,
  type FireAction,
  RELOAD_TICKS,
  WHEEL_RADIUS,
} from "@web-games/two-player-core/games/49-rocket-barrage";
import { useEffect, useMemo, useRef, useState } from "preact/hooks";
import type { SeatProps } from "../../catalog";
import { useSeatSink } from "../../input";
import { opponentName } from "../../shell/seats";
import { Burst, CoinArt, ReloadRing, RocketArt, SkyArt, WheelArt } from "./art";
import {
  aimOnScreen,
  BURST_TICKS,
  fieldLayout,
  reloadShare,
  restAngle,
  rocketAngle,
  toPixels,
} from "./geometry";
import "./rocketBarrage.css";
import { fill } from "../../i18n";
import { text } from "./messages";

const FIRE: FireAction = { type: "fire" };
const DULL_TICKS = 14;
const AIM_LENGTH = 34;

const label = (props: SeatProps<BarrageView, FireAction>): string => {
  const { view, phase, isBot, seat } = props;
  if (view.winner !== null) {
    if (view.winner === "draw") return text.allSquare;
    return view.winner === seat ? text.master : text.outFired;
  }
  if (phase === "countdown") return text.getReady;
  if (isBot) return text.botFires;
  return view.me.readyIn > 0 ? text.reloading : text.fire;
};

interface Pop {
  readonly key: number;
  readonly x: number;
  readonly y: number;
  readonly at: number;
  readonly own: boolean;
}

/** One seat of Rocket Barrage: the field upright with this seat's launcher at the bottom; the whole half is the fire button. */
export function RocketSeat(props: SeatProps<BarrageView, FireAction>) {
  const { seat, view, phase, mode, submit, feel, isBot, size, reducedMotion } = props;
  const rows = props.online && size.width < size.height;
  const layout = useMemo(() => {
    if (!rows) return fieldLayout(size);
    const field = fieldLayout({ width: size.width, height: size.height - 80 });
    return { ...field, top: field.top + 40 };
  }, [size, rows]);
  const rival = otherSeat(seat);
  const live = phase === "playing" && !isBot && view.winner === null;

  const [dullAt, setDullAt] = useState<number | null>(null);
  const latest = useRef({ live, tick: view.tick, layout, x: view.me.x, y: view.me.y });
  latest.current = { live, tick: view.tick, layout, x: view.me.x, y: view.me.y };

  // A press fires on pointer down. A second finger of the same seat simply tries again and is refused in the reload.
  const sink = useMemo<GestureSink | null>(
    () =>
      isBot
        ? null
        : {
            down: () => {
              const now = latest.current;
              if (!now.live) return;
              if (submit(FIRE)) feel.emit("tap", { seat, ...toPixels(now.layout, now.x, now.y) });
              else setDullAt(now.tick);
            },
            move: () => undefined,
            up: () => undefined,
            cancel: () => undefined,
          },
    [isBot, submit, feel, seat],
  );
  useSeatSink(sink);

  // Hits and coins: a wheel's flash jumping up is a hit on it, the coin vanishing is a pick-up.
  const before = useRef({
    me: view.me.flashLeft,
    rival: view.rival.flashLeft,
    hits: view.hits,
    coin: view.coin,
  });
  const [pops, setPops] = useState<readonly Pop[]>([]);
  useEffect(() => {
    const was = before.current;
    const hitMe = view.me.flashLeft > was.me;
    const hitRival = view.rival.flashLeft > was.rival;
    const coinTaken = was.coin !== null && view.coin === null;
    const fresh: Pop[] = [];
    if (hitMe)
      fresh.push({ key: view.tick * 4, x: view.me.x, y: view.me.y, at: view.tick, own: true });
    if (hitRival)
      fresh.push({
        key: view.tick * 4 + 1,
        x: view.rival.x,
        y: view.rival.y,
        at: view.tick,
        own: false,
      });
    if (coinTaken && was.coin)
      fresh.push({
        key: view.tick * 4 + 2,
        x: was.coin.x,
        y: was.coin.y,
        at: view.tick,
        own: view.hits[seat] > was.hits[seat],
      });
    if (fresh.length > 0 && !reducedMotion) {
      setPops((old) => [...old.filter((pop) => view.tick - pop.at < BURST_TICKS), ...fresh]);
    }
    // Sound and sparks come once per event: from the scorer's seat, and from the person's seat when the bot scores.
    if (!isBot) {
      const place = (x: number, y: number) => ({ seat, ...toPixels(layout, x, y) });
      if (hitRival) feel.emit("score", place(view.rival.x, view.rival.y));
      if (hitMe && mode === "bot") feel.emit("hit", place(view.me.x, view.me.y));
      if (coinTaken && was.coin && view.hits[seat] > was.hits[seat] && !hitRival) {
        feel.emit("score", place(was.coin.x, was.coin.y));
      }
    }
    before.current = {
      me: view.me.flashLeft,
      rival: view.rival.flashLeft,
      hits: view.hits,
      coin: view.coin,
    };
  }, [view, feel, seat, mode, isBot, layout, reducedMotion]);

  const dull = dullAt !== null && view.tick - dullAt < DULL_TICKS;
  const result = view.winner === null ? "none" : view.winner === seat ? "won" : "lost";
  const s = layout.scale;
  const me = toPixels(layout, view.me.x, view.me.y);
  const foe = toPixels(layout, view.rival.x, view.rival.y);
  const aim = aimOnScreen(view.me.heading, true);
  const meDir = aimOnScreen(view.me.heading, true);
  const foeDir = aimOnScreen(view.rival.heading, false);
  const perch = (WHEEL_RADIUS + 3) * s;
  const spin = (x: number): number => (reducedMotion ? 0 : x * 4);

  return (
    <div
      class={`rb-seat rb-seat--${seat}${live ? " rb-seat--live" : ""}`}
      data-testid={`rocket-seat-${seat}`}
      data-phase={phase}
      data-result={result}
      data-coin={view.coin ? "here" : "away"}
      data-reduced={reducedMotion ? "true" : "false"}
    >
      <svg
        class="rb-svg"
        width={size.width}
        height={size.height}
        viewBox={`0 0 ${size.width} ${size.height}`}
        role="img"
        aria-label={fill(text.sky, {
          own: view.hits[seat],
          name: opponentName(mode, seat),
          rival: view.hits[rival],
          target: view.target,
        })}
      >
        <SkyArt layout={layout} />
        {live ? (
          <line
            data-testid={`rocket-aim-${seat}`}
            class="rb-aim"
            x1={me.x + meDir.x * perch}
            y1={me.y + meDir.y * perch}
            x2={me.x + aim.x * (perch + AIM_LENGTH * s)}
            y2={me.y + aim.y * (perch + AIM_LENGTH * s)}
          />
        ) : null}
        {view.coin ? (
          <CoinArt
            cx={toPixels(layout, view.coin.x, view.coin.y).x}
            cy={toPixels(layout, view.coin.x, view.coin.y).y}
            scale={s}
          />
        ) : (
          <circle
            class="rb-coin-gap"
            cx={toPixels(layout, 50, 80).x}
            cy={toPixels(layout, 50, 80).y}
            r={COIN_RADIUS * s}
          />
        )}
        <g data-testid={`rocket-wheel-me-${seat}`} data-x={view.me.x.toFixed(1)}>
          <WheelArt
            cx={me.x}
            cy={me.y}
            scale={s}
            own
            spin={spin(view.me.x)}
            flash={view.me.flashLeft > 0}
          />
        </g>
        <g data-testid={`rocket-wheel-rival-${seat}`} data-x={view.rival.x.toFixed(1)}>
          <WheelArt
            cx={foe.x}
            cy={foe.y}
            scale={s}
            own={false}
            spin={spin(view.rival.x)}
            flash={view.rival.flashLeft > 0}
          />
        </g>
        <g
          data-testid={`rocket-rest-me-${seat}`}
          data-heading={view.me.heading.toFixed(1)}
          transform={`translate(${me.x + meDir.x * perch} ${me.y + meDir.y * perch}) rotate(${restAngle(view.me.heading, true).toFixed(1)})`}
        >
          <RocketArt scale={s * 0.8} own trail={false} />
        </g>
        <g
          data-testid={`rocket-rest-rival-${seat}`}
          data-heading={view.rival.heading.toFixed(1)}
          transform={`translate(${foe.x + foeDir.x * perch} ${foe.y + foeDir.y * perch}) rotate(${restAngle(view.rival.heading, false).toFixed(1)})`}
        >
          <RocketArt scale={s * 0.8} own={false} trail={false} />
        </g>
        <ReloadRing
          testid={`rocket-reload-${seat}`}
          cx={me.x}
          cy={me.y}
          radius={(WHEEL_RADIUS + 4.5) * s}
          share={reloadShare(view.me.readyIn, RELOAD_TICKS)}
        />
        <g data-testid={`rocket-flying-${seat}`} data-count={view.rockets.length}>
          {view.rockets.map((rocket, i) => {
            const at = toPixels(layout, rocket.x, rocket.y);
            return (
              <g
                // Rockets have no id in a view; they are drawn in the order the core lists them.
                key={i}
                data-mine={rocket.mine ? "true" : "false"}
                transform={`translate(${at.x.toFixed(1)} ${at.y.toFixed(1)}) rotate(${rocketAngle(rocket).toFixed(1)})`}
              >
                <RocketArt scale={s * 0.8} own={rocket.mine} />
              </g>
            );
          })}
        </g>
        {pops
          .filter((pop) => view.tick - pop.at < BURST_TICKS)
          .map((pop) => (
            <Burst
              key={pop.key}
              cx={toPixels(layout, pop.x, pop.y).x}
              cy={toPixels(layout, pop.x, pop.y).y}
              age={view.tick - pop.at}
              own={pop.own}
            />
          ))}
      </svg>
      <div class={rows ? "rb-side rb-side--rows" : "rb-side"}>
        <div>
          <p class="duo-hud duo-hud--score duo-hud--inline">
            <span class="duo-hud__label">{opponentName(mode, seat)}</span>
            <strong class="duo-hud__value" data-testid={`rocket-rival-${seat}`}>
              {view.hits[rival]}
            </strong>
          </p>
          <p class="rb-goal">{fill(text.firstTo, { target: view.target })}</p>
        </div>
        <div>
          <p class="duo-hud duo-hud--score duo-hud--inline">
            <span class="duo-hud__label">{text.hits}</span>
            <strong
              class={dull ? "duo-hud__value rb-hits rb-hits--dull" : "duo-hud__value rb-hits"}
              data-testid={`rocket-hits-${seat}`}
            >
              {view.hits[seat]}
            </strong>
          </p>
          <p class="duo-hud duo-hud--hint duo-hud--inline" data-testid={`rocket-label-${seat}`}>
            {label(props)}
          </p>
        </div>
      </div>
    </div>
  );
}
