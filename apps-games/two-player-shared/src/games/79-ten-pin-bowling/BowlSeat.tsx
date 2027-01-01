import type { GestureSink } from "@web-games/two-player-core";
import {
  type BowlAction,
  type BowlView,
  HEAD_PIN_Y,
} from "@web-games/two-player-core/games/79-ten-pin-bowling";
import { useEffect, useMemo, useRef, useState } from "preact/hooks";
import type { SeatProps } from "../../catalog";
import { fill } from "../../i18n";
import { plural } from "../../i18n/format";
import { useSeatSink } from "../../input";
import { useHudText } from "../../layout/Hud";
import { opponentName, sideName, sideText } from "../../shell/seats";
import {
  boxOf,
  FOUL_Y,
  LANE_CX,
  LANE_SCALE,
  MINI_CX,
  MINI_FOUL_Y,
  MINI_SCALE,
  onLane,
  originOf,
  pictureOf,
  placeBall,
  seatPointOf,
  VIEW_H,
  VIEW_W,
} from "./geometry";
import { Lane, lanePins } from "./Lane";
import { text } from "./messages";
import { Header, Strip, Totals } from "./Score";
import { statusText } from "./status";
import { rollOf, type Sample } from "./swipe";
import "./bowling.css";

const TRAIL_MAX = 48;

/**
 * One seat of Ten Pin Bowling: its own lane upright in this seat's frame (the shell turns the top
 * copy), a scoreboard strip under it and the rival's lane small at the side. The seat to roll
 * presses where the ball should start and swipes up; a bowed swipe adds hook. One finger.
 */
export function BowlSeat({
  seat,
  view,
  phase,
  mode,
  submit,
  feel,
  isBot,
  size,
  online,
  reducedMotion,
}: SeatProps<BowlView, BowlAction>) {
  const playing = phase === "playing";
  const live = playing && view.yourTurn && !isBot;
  const svg = useRef<SVGSVGElement>(null);
  const latest = useRef({ live, size, feel, seat, isBot, mode });
  latest.current = { live, size, feel, seat, isBot, mode };
  const [placed, setPlaced] = useState<number>(0);
  const [trail, setTrail] = useState<readonly { x: number; y: number }[]>([]);
  const [tooSlow, setTooSlow] = useState(false);

  const sink = useMemo<GestureSink | null>(() => {
    if (isBot) return null;
    let active: number | null = null;
    let samples: Sample[] = [];
    let ballX = 0;
    const picture = (point: { x: number; y: number }) => {
      const now = latest.current;
      return pictureOf(boxOf(svg.current, now.size), point, originOf(svg.current));
    };
    const finish = (): void => {
      active = null;
      samples = [];
      setTrail([]);
    };
    return {
      down: (id, point, time) => {
        if (active !== null || !latest.current.live) return;
        active = id;
        samples = [{ ...point, t: time }];
        ballX = placeBall(picture(point).x);
        setPlaced(ballX);
        setTooSlow(false);
        setTrail([picture(point)]);
      },
      move: (id, point, time) => {
        if (id !== active) return;
        samples.push({ ...point, t: time });
        if (samples.length > 400) samples.splice(1, samples.length - 400);
        setTrail((old) => [...old.slice(-(TRAIL_MAX - 1)), picture(point)]);
      },
      up: (id, point, time) => {
        if (id !== active) return;
        samples.push({ ...point, t: time });
        const roll = rollOf(ballX, samples);
        finish();
        if (roll && !submit(roll)) setTooSlow(true);
      },
      cancel: (id) => {
        if (id === active) finish();
      },
    };
  }, [isBot, submit]);
  useSeatSink(sink);

  // The roll that ends gets one sound and spark, from the seat of the player who rolled, or from
  // the player's seat when the bot rolled.
  const shown = useRef(view.last);
  useEffect(() => {
    const last = view.last;
    const before = shown.current;
    shown.current = last;
    if (!last || last === before) return;
    const now = latest.current;
    const mine = last.seat === now.seat;
    if (now.isBot || (!mine && now.mode !== "bot")) return;
    const at = seatPointOf(
      boxOf(svg.current, now.size),
      onLane(0, HEAD_PIN_Y + 8),
      originOf(svg.current),
    );
    const event = last.strike ? "win" : last.spare ? "hit" : last.pins > 0 ? "score" : "miss";
    now.feel.emit(event, { seat: now.seat, ...at });
  }, [view.last]);

  const rival = seat === "p1" ? "p2" : "p1";
  const rivalLabel = opponentName(mode, seat);
  const ownLabel = sideName(mode, seat);
  const mineRolling = view.turnSeat === seat;
  const aiming = view.stage === "aim";
  const status = useHudText(statusText(view, playing, isBot, tooSlow, mode));
  const result = view.winner === null ? "none" : view.winner === view.you ? "won" : "lost";
  const ball = mineRolling && view.stage === "roll" ? view.ball : null;
  const rivalBall = !mineRolling && view.stage === "roll" ? view.ball : null;
  const sweeping = view.stage === "beat" && view.last !== null;
  const burst = view.stage === "beat" && view.last?.strike === true;
  const pull =
    trail.length > 1 ? trail.map((p) => `${p.x.toFixed(1)},${p.y.toFixed(1)}`).join(" ") : "";
  return (
    <div
      data-online={online === true || undefined}
      class={`bw-seat bw-seat--${seat}${live ? " bw-seat--live" : ""}`}
      data-testid={`bowl-${seat}`}
      data-phase={phase}
      data-turn={view.yourTurn ? "yours" : "rival"}
      data-stage={view.stage}
      data-result={result}
      data-reduced={reducedMotion ? "true" : "false"}
    >
      <svg
        ref={svg}
        class="bw-svg"
        viewBox={`0 0 ${VIEW_W} ${VIEW_H}`}
        preserveAspectRatio="xMidYMid meet"
        role="img"
        aria-label={fill(text.lane, { pins: plural(text.pins, view.totals[view.you]) })}
      >
        <rect width={VIEW_W} height={VIEW_H} class="bw-backdrop" />
        <Lane
          seat={seat}
          testid={`lane-${seat}`}
          pins={lanePins(view, seat)}
          ball={ball}
          restX={live ? placed : 0}
          scale={LANE_SCALE}
          cx={LANE_CX}
          foulY={FOUL_Y}
          lit={playing && aiming && mineRolling}
          dim={!(mineRolling && playing && view.winner === null)}
          still={reducedMotion}
          sweeping={sweeping && mineRolling}
          detail
        />
        <text x={MINI_CX} y="50" text-anchor="middle" class="bw-label" data-testid="mini-label">
          {sideText(mode, rival, text.yourLane, text.theirLane)}
        </text>
        <Lane
          seat={rival}
          testid={`lane-${rival}`}
          pins={lanePins(view, rival)}
          ball={rivalBall}
          restX={0}
          scale={MINI_SCALE}
          cx={MINI_CX}
          foulY={MINI_FOUL_Y}
          lit={false}
          dim={mineRolling || view.winner !== null}
          still={reducedMotion}
          sweeping={sweeping && !mineRolling}
          detail={false}
        />
        {live && pull ? <polyline points={pull} class="bw-swipe" data-testid="swipe" /> : null}
        {live && !pull && !reducedMotion ? (
          <path
            d={`M${LANE_CX + placed * LANE_SCALE} ${FOUL_Y - 34} l-8 14 h16 z`}
            class="bw-hint"
            data-testid="hint"
          />
        ) : null}
        {burst ? (
          <g data-testid="burst" class={reducedMotion ? "bw-burst" : "bw-burst bw-burst--pop"}>
            <polygon
              points={Array.from({ length: 10 }, (_, i) => {
                const a = (i / 10) * 2 * Math.PI;
                const r = i % 2 === 0 ? 52 : 26;
                const p = onLane(0, HEAD_PIN_Y + 8);
                return `${(p.x + r * Math.cos(a)).toFixed(1)},${(p.y + r * Math.sin(a)).toFixed(1)}`;
              }).join(" ")}
              class="bw-burst__star"
            />
          </g>
        ) : null}
        <Totals view={view} ownLabel={ownLabel} rivalLabel={rivalLabel} />
        <Strip view={view} ownLabel={ownLabel} rivalLabel={rivalLabel} />
        <Header compact={online === true} view={view} status={status} />
      </svg>
    </div>
  );
}
