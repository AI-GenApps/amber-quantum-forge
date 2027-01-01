import type { Point, Seat } from "@web-games/two-player-core";
import {
  type TankAction,
  type TankSeatView,
  WIDTH,
} from "@web-games/two-player-core/games/40-tank-duel";
import { useEffect, useMemo, useRef, useState } from "preact/hooks";
import type { SeatProps } from "../../catalog";
import { useSeatSink } from "../../input";
import { GameHint } from "../../layout";
import { boardViewer, sideName } from "../../shell/seats";
import {
  frameFor,
  ghostAt,
  pipsOf,
  reloadShare,
  SEAT_COLOUR,
  STICK_RADIUS,
  type StickSide,
  toPixel,
} from "./field";
import { makeTankSink, type StickDraw, type TankSink } from "./sticks";
import { Arena, Shell, Tank } from "./TankArt";
import "./tank.css";
import { fill } from "../../i18n";
import { sideText } from "../../shell/seats";
import { text } from "./messages";

const rivalOf = (seat: Seat): Seat => (seat === "p1" ? "p2" : "p1");

interface Draws {
  readonly move: StickDraw | null;
  readonly aim: StickDraw | null;
}

/** Sound, buzz and sparks for this seat's own tank: a shell leaving the barrel, a hit taken. */
const useTankFeel = (
  { seat, view, feel }: Pick<SeatProps<TankSeatView, TankAction>, "seat" | "view" | "feel">,
  frame: ReturnType<typeof frameFor>,
): void => {
  const before = useRef<TankSeatView | null>(null);
  useEffect(() => {
    const last = before.current;
    before.current = view;
    if (!last || view.tick < last.tick) return;
    const at = { seat, ...toPixel(frame, view.own) };
    if (view.own.hp < last.own.hp) feel.emit("hit", at);
    else if (view.own.reload > last.own.reload) feel.emit("tap", at);
  }, [seat, view, feel, frame]);
};

/** One seat of Tank Duel: the whole arena upright, this seat's tank starting at the bottom. */
export function TankSeat(props: SeatProps<TankSeatView, TankAction>) {
  const { seat, view, phase, mode, isBot, submit, size, feel, reducedMotion } = props;
  const rival = rivalOf(seat);
  const frame = useMemo(() => frameFor(size), [size]);
  const [draws, setDraws] = useState<Draws>({ move: null, aim: null });
  const width = useRef(size.width);
  width.current = size.width;
  const oneStick = view.oneStick;

  const held = useRef<TankSink | null>(null);
  const sink = useMemo(() => {
    if (isBot) {
      held.current = null;
      return null;
    }
    const made = makeTankSink({
      submit,
      oneStick,
      width: () => width.current,
      onDraw: (side, draw) => setDraws((now) => ({ ...now, [side]: draw })),
    });
    held.current = made;
    return made.sink;
  }, [isBot, submit, oneStick]);
  useSeatSink(sink);
  // A thumb still down when the countdown ends (or the next round starts) keeps steering.
  useEffect(() => {
    if (phase === "playing") held.current?.replay();
  }, [phase]);
  useTankFeel({ seat, view, feel }, frame);

  const motion = !reducedMotion;
  const label = isBot
    ? text.botDrives
    : phase === "countdown"
      ? text.getReady
      : draws.move || draws.aim
        ? ""
        : oneStick
          ? text.oneStick
          : text.twoSticks;
  const sticks: readonly StickSide[] = oneStick ? ["move"] : ["move", "aim"];

  return (
    <div
      class={`tank-seat tank-seat--${seat}`}
      data-testid={`tank-${seat}`}
      data-phase={phase}
      data-tick={view.tick}
      data-onestick={oneStick ? "true" : "false"}
      data-reduced={reducedMotion ? "true" : "false"}
      style={{ "--duo-side": `${Math.floor((size.width - WIDTH * frame.scale) / 2)}px` }}
    >
      <svg
        class="tank-seat__field"
        width={size.width}
        height={size.height}
        viewBox={frame.viewBox}
        preserveAspectRatio="xMidYMid meet"
        role="img"
        aria-label={fill(text.arena, {
          viewer: boardViewer(seat, props.online),
          own: sideName(mode, seat),
          ownHp: view.own.hp,
          rival: sideName(mode, rival),
          rivalHp: view.rival.hp,
        })}
      >
        <rect
          class="tank-seat__outside"
          x={frame.left}
          y={frame.top}
          width={frame.wide}
          height={frame.high}
        />
        <Arena own={SEAT_COLOUR[seat]} rival={SEAT_COLOUR[rival]} />
        {view.shells.map((shell, index) => (
          <Shell key={index} shell={shell} seat={seat} testId={`tank-shell-${index}-${seat}`} />
        ))}
        <Tank
          tank={view.rival}
          colour={SEAT_COLOUR[rival]}
          testId={`tank-rival-${seat}`}
          motion={motion}
        />
        <Tank
          tank={view.own}
          colour={SEAT_COLOUR[seat]}
          testId={`tank-own-${seat}`}
          motion={motion}
        />
      </svg>
      <svg class="tank-seat__sticks" width={size.width} height={size.height} aria-hidden="true">
        {sticks.map((side) => {
          const draw = draws[side];
          const home: Point = ghostAt(side, size, oneStick);
          const origin = draw?.origin ?? home;
          return (
            <g
              key={side}
              data-testid={`tank-stick-${side}-${seat}`}
              data-held={draw ? "true" : "false"}
            >
              <circle
                class={draw ? "tank-stick__base" : "tank-stick__base tank-stick__base--ghost"}
                cx={origin.x}
                cy={origin.y}
                r={STICK_RADIUS}
              />
              {draw ? (
                <circle
                  class="tank-stick__knob"
                  cx={origin.x + draw.tilt.x * STICK_RADIUS}
                  cy={origin.y + draw.tilt.y * STICK_RADIUS}
                  r="14"
                  style={{ fill: SEAT_COLOUR[seat] }}
                />
              ) : (
                <text class="tank-stick__word" x={origin.x} y={origin.y + 4} text-anchor="middle">
                  {side === "move" ? text.drive : text.aim}
                </text>
              )}
            </g>
          );
        })}
      </svg>
      <p class="duo-hud duo-hud--score duo-hud--side" aria-hidden="true">
        <span class="duo-hud__label">{sideText(mode, seat, text.yourHp, text.hpOf)}</span>
        <span class="tank-hp tank-hp--mine" data-testid={`tank-hp-mine-${seat}`}>
          {pipsOf(view.own.hp).map((full, i) => (
            <i key={i} class={full ? "tank-hp__pip tank-hp__pip--full" : "tank-hp__pip"} />
          ))}
          <b class="tank-reload">
            <i style={{ width: `${Math.round(reloadShare(view.own.reload) * 100)}%` }} />
          </b>
        </span>
      </p>
      <p class="duo-hud duo-hud--score duo-hud--side duo-hud--right" aria-hidden="true">
        <span class="duo-hud__label">{sideText(mode, rival, text.yourHp, text.hpOf)}</span>
        <span class="tank-hp" data-testid={`tank-hp-rival-${seat}`}>
          {pipsOf(view.rival.hp).map((full, i) => (
            <i key={i} class={full ? "tank-hp__pip tank-hp__pip--rival" : "tank-hp__pip"} />
          ))}
        </span>
      </p>
      <GameHint class="duo-hud--side" data-testid={`tank-label-${seat}`}>
        {label}
      </GameHint>
    </div>
  );
}
