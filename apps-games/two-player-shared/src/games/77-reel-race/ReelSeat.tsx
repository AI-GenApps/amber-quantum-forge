import type { GestureSink } from "@web-games/two-player-core";
import type { ReelView, TapAction } from "@web-games/two-player-core/games/77-reel-race";
import { useEffect, useMemo, useRef, useState } from "preact/hooks";
import type { SeatProps } from "../../catalog";
import { fill } from "../../i18n";
import { useSeatSink } from "../../input";
import { GameHint, GameScore } from "../../layout";
import { opponentName } from "../../shell/seats";
import { playText } from "../messages/play";
import { text } from "./messages";
import {
  AIM_LINE,
  ANCHOR,
  along,
  labelOf,
  lineDegrees,
  linePath,
  type Splash,
  STAGE,
  SWEEP,
  WIN_POINTS,
} from "./pond";
import {
  Bobber,
  FishArt,
  JellyArt,
  RodMount,
  SplashRings,
  SwimmingFish,
  Water,
  ZapSpark,
} from "./ReelArt";
import "./reelRace.css";

const SEAT_COLOUR = { p1: "#FF6B57", p2: "#4F9DFF" } as const;
const SPLASH_TICKS = 40;
/** Height kept under the pond for the hint. */
const HINT_ROOM = 44;

type Props = SeatProps<ReelView, TapAction>;

/** The faint arc the aim swings across, with the dotted aim line at the swing angle. */
function AimGuide({ angle }: { angle: number }) {
  const left = along(-SWEEP, 110);
  const right = along(SWEEP, 110);
  const tip = along(angle, AIM_LINE);
  return (
    <g class="rr-aim" data-testid="reel-aim" data-angle={angle.toFixed(3)}>
      <path class="rr-aim__arc" d={`M${left.x} ${left.y} A110 110 0 0 1 ${right.x} ${right.y}`} />
      <line class="rr-aim__line" x1={ANCHOR.x} y1={ANCHOR.y} x2={tip.x} y2={tip.y} />
      <circle class="rr-aim__tip" cx={tip.x} cy={tip.y} r="5" />
    </g>
  );
}

/** One seat of Reel Race: its own pond upright, the rod at its edge and a big tap pad. */
export function ReelSeat(props: Props) {
  const { seat, view, phase, submit, feel, isBot, size, reducedMotion } = props;
  const rival = seat === "p1" ? "p2" : "p1";
  const hook = view.hook;
  const points = view.points[seat];
  const colour = SEAT_COLOUR[seat];

  const sink = useMemo<GestureSink | null>(
    () =>
      isBot
        ? null
        : {
            down: (_id, point) => {
              if (submit({ type: "tap" })) feel.emit("tap", { seat, x: point.x, y: point.y });
            },
            move: () => undefined,
            up: () => undefined,
            cancel: () => undefined,
          },
    [isBot, submit, feel, seat],
  );
  useSeatSink(sink);

  // A landed fish, a zap: sparks and sound once, and the splash that follows.
  const [splash, setSplash] = useState<Splash | null>(null);
  const seen = useRef({ points, phase: hook.phase, tick: view.tick });
  seen.current.tick = view.tick;
  const box = useRef(size);
  box.current = size;
  useEffect(() => {
    const before = seen.current;
    const home = { seat, x: box.current.width / 2, y: box.current.height - 100 };
    if (points > before.points) {
      setSplash({ at: before.tick, gained: points - before.points });
      feel.emit("score", home);
    }
    if (hook.phase === "locked" && before.phase !== "locked") feel.emit("hit", home);
    seen.current = { points, phase: hook.phase, tick: before.tick };
  }, [points, hook.phase, seat, feel]);

  const state =
    view.result === null
      ? "open"
      : view.result === "draw"
        ? "draw"
        : view.result === seat
          ? "won"
          : "lost";
  const label = labelOf(view, seat, phase, isBot, opponentName(props.mode, seat));
  const tip = { x: ANCHOR.x + hook.x, y: ANCHOR.y - hook.y };
  const out = hook.phase !== "aim" && hook.phase !== "locked";
  const age = splash === null ? null : view.tick - splash.at;
  const fresh = age !== null && age >= 0 && age < SPLASH_TICKS;
  const heading = lineDegrees(hook.angle);
  const reel = hook.reel;

  return (
    <div
      class={`rr rr--${seat} rr--${state}`}
      data-testid={`reel-${seat}`}
      data-state={state}
      data-phase={hook.phase}
      data-points={points}
      data-pulls={reel?.pulls ?? 0}
      data-need={reel?.need ?? 0}
      data-fish={view.fish.length}
      data-ready={view.ready ? "true" : "false"}
      data-reduced={reducedMotion ? "true" : "false"}
    >
      <svg
        class="rr__stage"
        width={size.width}
        height={size.height - HINT_ROOM}
        viewBox={`0 0 ${STAGE.width} ${STAGE.height}`}
        preserveAspectRatio="xMidYMax meet"
        role="img"
        aria-label={fill(text.pond, { points, total: WIN_POINTS })}
      >
        <Water seat={seat} tick={reducedMotion ? 0 : view.tick} />
        {hook.phase === "aim" ? <AimGuide angle={hook.angle} /> : null}
        {view.fish.map((fish) => (
          <SwimmingFish key={fish.id} fish={fish} />
        ))}
        {view.jelly.map((jelly, n) => (
          // Jellyfish have no id in the core; a pond holds one or two, so the index is stable.
          <JellyArt key={`jelly-${n}`} jelly={jelly} tick={view.tick} still={reducedMotion} />
        ))}
        {out || hook.phase === "locked" ? <path class="rr-line" d={linePath(tip)} /> : null}
        {reel !== null ? (
          <g
            data-testid="reel-hooked"
            transform={`translate(${tip.x} ${tip.y}) rotate(${heading}) translate(${-(reel.big ? 28 : 18)} 0)`}
          >
            <FishArt
              r={reel.big ? 26 : 16}
              big={reel.big}
              dir={1}
              tone={reel.big ? "#2EC4B6" : "#FFD166"}
            />
          </g>
        ) : null}
        <RodMount colour={colour} />
        <Bobber x={tip.x} y={tip.y} colour={colour} />
        {hook.phase === "locked" && !reducedMotion ? <ZapSpark left={hook.lockLeft} /> : null}
        {fresh && !reducedMotion ? <SplashRings since={age} /> : null}
        {fresh && splash !== null ? (
          <text
            class="rr__gain"
            data-testid={`reel-gain-${seat}`}
            x={ANCHOR.x}
            y={ANCHOR.y - 40 - (reducedMotion ? 0 : age)}
            text-anchor="middle"
          >
            +{splash.gained}
          </text>
        ) : null}
        {reel !== null ? (
          <g class="rr-meter" data-testid={`reel-meter-${seat}`}>
            <rect class="rr-meter__track" x="14" y="418" width="124" height="14" rx="7" />
            <rect
              class="rr-meter__fill"
              x="14"
              y="418"
              width={124 * (reel.pulls / reel.need)}
              height="14"
              rx="7"
              fill={colour}
            />
          </g>
        ) : null}
      </svg>
      <GameScore
        class="duo-hud--foot"
        label={playText.points}
        value={points}
        of={WIN_POINTS}
        data-testid={`reel-points-${seat}`}
      />
      <GameScore
        class="duo-hud--foot"
        label={opponentName(props.mode, seat)}
        value={view.points[rival]}
        corner="right"
        data-testid={`reel-rival-${seat}`}
      />
      {(!props.online || phase !== "match-end") && (
        <GameHint class={`rr__label rr__label--${label.tone}`} data-testid={`reel-label-${seat}`}>
          {label.text}
        </GameHint>
      )}
    </div>
  );
}
