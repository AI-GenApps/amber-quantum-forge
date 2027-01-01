import type { SnowAction, SnowView } from "@web-games/two-player-core/games/3-snow-fight";
import { OWN_X } from "@web-games/two-player-core/games/3-snow-fight";
import type { SeatProps } from "../../catalog";
import { useSeatSink } from "../../input";
import { GameHint } from "../../layout";
import { opponentName } from "../../shell/seats";
import { Backdrop, Flurry, HealthBar, LandingMark, PullRing, Snow, Thrower } from "./SnowArt";
import {
  ARENA_Y,
  aimReadout,
  aimSeconds,
  aimShare,
  fitStage,
  HAND,
  handOffset,
  STAGE,
  snowState,
  statusText,
  throwLabel,
} from "./scene";
import { usePullGesture } from "./usePull";
import { useSnowFeel } from "./useSnowFeel";
import "./snowFight.css";
import { fill } from "../../i18n";
import { text } from "./messages";

/**
 * One seat of Snow Fight: the whole arena drawn upright with the seat's own thrower on the left. The
 * seat to move pulls back anywhere below the health strip and lifts to throw; the waiting seat sees
 * the ring greyed and the rival's ball fly.
 */
export function SnowSeat(props: SeatProps<SnowView, SnowAction>) {
  const { seat, view, phase, mode, submit, feel, isBot, size, reducedMotion } = props;
  const playing = phase === "playing";
  const aiming = playing && view.yourTurn && view.stage === "aim";
  const live = aiming && !isBot;
  const rivalName = opponentName(mode, seat);

  const fit = fitStage(size);
  const sink = usePullGesture({ live, isBot, fit, height: size.height, submit });
  useSeatSink(sink);
  useSnowFeel({ view, feel, seat, quiet: isBot, fit });

  const state = snowState(view);
  const last = view.last;
  const beat = (view.stage === "beat" || view.stage === "over") && last !== null;
  const hand = handOffset(view.pull);
  const readout = aiming ? aimReadout(view) : null;
  const power = aiming && view.aim !== null ? view.aim.power : 0;
  const hitOnOwn = beat && !last.byYou && last.damage > 0;
  const hitOnRival = beat && last.byYou && last.damage > 0;
  const ownDown = view.health[seat] <= 0;
  const rivalSeat = seat === "p1" ? "p2" : "p1";
  const rivalDown = view.health[rivalSeat] <= 0;

  return (
    <div
      class={`sf sf--${seat} sf--${state}${live ? " sf--live" : ""}`}
      data-testid={`snow-${seat}`}
      data-state={state}
      data-stage={view.stage}
      data-turn={view.turn}
      data-your-turn={view.yourTurn ? "true" : "false"}
      data-throw={view.throwNo}
      data-pulling={view.pull === null ? "false" : "true"}
      data-reduced={reducedMotion ? "true" : "false"}
    >
      <svg
        class="sf__stage"
        width={size.width}
        height={size.height}
        viewBox={`0 0 ${STAGE.width} ${STAGE.height}`}
        preserveAspectRatio="xMidYMid meet"
        role="img"
        aria-label={fill(text.arena, {
          own: view.health[seat],
          rival: view.health[rivalSeat],
          name: rivalName,
        })}
      >
        <Backdrop id={seat} still={reducedMotion} />
        <Snow view={view} />
        {view.marks.map((mark, index) => (
          <LandingMark key={`${index}-${mark.x.toFixed(1)}`} mark={mark} />
        ))}
        <Thrower
          at={view.own}
          facing={1}
          side="own"
          down={ownDown}
          wobbleKey={hitOnOwn ? view.throwNo : null}
          still={reducedMotion}
          testId="thrower-own"
        />
        <Thrower
          at={view.rival}
          facing={-1}
          side="rival"
          down={rivalDown}
          wobbleKey={hitOnRival ? view.throwNo : null}
          still={reducedMotion}
          testId="thrower-rival"
        />
        <PullRing at={view.own} power={power} live={aiming} />
        {aiming && view.pull !== null ? (
          <g class="sf-sling" data-testid="sling">
            <line
              x1={view.own.x + HAND.x}
              y1={ARENA_Y + view.own.y + HAND.y}
              x2={view.own.x + HAND.x + hand.x}
              y2={ARENA_Y + view.own.y + HAND.y + hand.y}
            />
            <circle
              cx={view.own.x + HAND.x + hand.x}
              cy={ARENA_Y + view.own.y + HAND.y + hand.y}
              r="1.6"
            />
          </g>
        ) : null}
        {aiming
          ? view.preview.map((dot, index) => (
              <circle
                key={index}
                class="sf-dot"
                cx={dot.x}
                cy={ARENA_Y + dot.y}
                r="0.7"
                opacity={1 - (index / Math.max(1, view.preview.length)) * 0.6}
              />
            ))
          : null}
        {view.trail.length > 1 ? (
          <polyline
            class="sf-trail"
            data-testid="trail"
            points={view.trail
              .slice(-28)
              .map((p) => `${p.x.toFixed(1)},${(ARENA_Y + p.y).toFixed(1)}`)
              .join(" ")}
          />
        ) : null}
        {view.ball ? (
          <circle
            class="sf-ball"
            data-testid="ball"
            cx={view.ball.x}
            cy={ARENA_Y + view.ball.y}
            r="1.35"
          />
        ) : null}
        {beat && last.end !== "out" ? (
          <Flurry
            key={view.throwNo}
            at={last.landing}
            big={last.end === "hit"}
            still={reducedMotion}
          />
        ) : null}
        {readout ? (
          <text
            class="sf-readout"
            data-testid="readout"
            x={OWN_X + 2}
            y={ARENA_Y + view.own.y - 16}
            text-anchor="middle"
          >
            {readout}
          </text>
        ) : null}
        <g class="sf-bank">
          <path
            d={`M -12 ${STAGE.height} L -12 84 Q 20 76 50 80 Q 80 76 112 84 L 112 ${STAGE.height} Z`}
          />
        </g>
        <HealthBar health={view.health[seat]} side="own" testId={`snow-hp-${seat}`} />
        <HealthBar health={view.health[rivalSeat]} side="rival" testId={`snow-rival-hp-${seat}`} />
        <text
          class="sf-throwno"
          x="50"
          y="5.2"
          text-anchor="middle"
          data-testid={`snow-throw-${seat}`}
        >
          {throwLabel(view)}
        </text>
        {aiming ? (
          <g class="sf-timer" data-testid="aim-timer" data-seconds={aimSeconds(view)}>
            <rect class="sf-timer__track" x="42" y="7.2" width="16" height="1.6" rx="0.8" />
            <rect
              class="sf-timer__fill"
              x="42"
              y="7.2"
              width={16 * aimShare(view)}
              height="1.6"
              rx="0.8"
            />
          </g>
        ) : null}
      </svg>
      <GameHint class={view.yourTurn ? "" : "duo-hud--keep"} data-testid={`snow-label-${seat}`}>
        {statusText(view, playing, isBot, rivalName)}
      </GameHint>
    </div>
  );
}
