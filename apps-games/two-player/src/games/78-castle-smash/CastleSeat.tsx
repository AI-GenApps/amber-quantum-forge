import type { GestureSink } from "@web-games/two-player-core";
import type { CastleAction, CastleView } from "@web-games/two-player-core/games/78-castle-smash";
import { useMemo, useRef } from "preact/hooks";
import type { SeatProps } from "../../catalog";
import { useSeatSink } from "../../input";
import {
  CannonArt,
  Courtyard,
  DustRing,
  LandingMarker,
  RivalStub,
  SoldierArt,
  Wall,
} from "./CastleArt";
import {
  ballPose,
  CANNON_Y,
  castleState,
  clockText,
  fitStage,
  footLabel,
  goalLabel,
  LANE_X,
  reloadShare,
  STAGE,
  WALL_Y,
} from "./courtyard";
import { useCastleFeel } from "./useCastleFeel";
import "./castleSmash.css";

const CHARGE_ON: CastleAction = { type: "charge", on: true };
const CHARGE_OFF: CastleAction = { type: "charge", on: false };

/**
 * One seat of Castle Smash: its own wall and cannon at the bottom, the rival's army marching down
 * the lane at it. Hold anywhere in the half to charge, lift to fire. Only the first finger counts;
 * a second finger is ignored, so the cannon is never fired twice.
 */
export function CastleSeat(props: SeatProps<CastleView, CastleAction>) {
  const { seat, view, phase, submit, feel, isBot, size, reducedMotion } = props;
  const playing = phase === "playing";
  const rival = seat === "p1" ? "p2" : "p1";

  const latest = useRef({ playing, submit });
  latest.current = { playing, submit };
  const finger = useRef<number | null>(null);

  const sink = useMemo<GestureSink | null>(() => {
    if (isBot) return null;
    const release = (id: number): void => {
      if (finger.current !== id) return;
      finger.current = null;
      latest.current.submit(CHARGE_OFF);
    };
    return {
      down: (id) => {
        if (finger.current !== null || !latest.current.playing) return;
        if (latest.current.submit(CHARGE_ON)) finger.current = id;
      },
      move: () => undefined,
      up: (id) => release(id),
      cancel: (id) => release(id),
    };
  }, [isBot]);
  useSeatSink(sink);
  // A finger still down when the round ends has nothing to release.
  if (!playing) finger.current = null;

  const frame = fitStage(size);
  useCastleFeel({ view, feel, seat, quiet: isBot, frame });

  const state = castleState(view);
  const cannon = view.cannon;
  const ball = cannon.ball === null ? null : ballPose(cannon.ball.landing, cannon.ball.eta);
  const rivalLeaked = view.points[rival];
  return (
    <div
      class={`cs cs--${seat} cs--${state}`}
      data-testid={`castle-${seat}`}
      data-state={state}
      data-held={cannon.held ? "true" : "false"}
      data-power={cannon.power.toFixed(2)}
      data-shots={cannon.shots}
      data-reload={cannon.reload}
      data-incoming={view.incoming.length}
      data-reduced={reducedMotion ? "true" : "false"}
    >
      <svg
        class="cs__stage"
        width={size.width}
        height={size.height}
        viewBox={`0 0 ${STAGE.width} ${STAGE.height}`}
        preserveAspectRatio="xMidYMid meet"
        role="img"
        aria-label={`Courtyard, you have ${view.points[seat]} of ${view.goal} points`}
      >
        <Courtyard />
        <Wall far y={-10} />
        <RivalStub reloading={view.rivalReload > 0} />
        {view.incoming.map((soldier) => (
          <SoldierArt key={soldier.id} soldier={soldier} still={reducedMotion} />
        ))}
        {cannon.ball === null && cannon.lastLanding !== null ? (
          <DustRing key={cannon.shots} landing={cannon.lastLanding} still={reducedMotion} />
        ) : null}
        {cannon.held && state === "open" ? (
          <LandingMarker range={cannon.range} ready={cannon.reload === 0} />
        ) : null}
        {ball ? (
          <g class="cs-ball" data-testid="ball" data-eta={cannon.ball?.eta}>
            <ellipse
              class="cs-ball__shadow"
              cx={LANE_X}
              cy={ball.shadowY}
              rx={ball.r}
              ry={ball.r * 0.4}
            />
            <circle class="cs-ball__body" cx={ball.x} cy={ball.y} r={ball.r} />
            <circle
              class="cs-ball__shine"
              cx={ball.x - ball.r * 0.3}
              cy={ball.y - ball.r * 0.35}
              r={ball.r * 0.3}
            />
          </g>
        ) : null}
        <g class="cs-near">
          <Wall y={WALL_Y} />
          {rivalLeaked > 0 && !reducedMotion ? (
            <rect
              key={rivalLeaked}
              class="cs-wall__flash"
              x="0"
              y={WALL_Y - 4}
              width={STAGE.width}
              height="72"
            />
          ) : null}
        </g>
        <CannonArt
          power={cannon.power}
          held={cannon.held && state === "open"}
          reload={reloadShare(cannon.reload)}
          shots={cannon.shots}
          still={reducedMotion}
        />
        <text class="cs-own" x="14" y="16" data-testid={`castle-points-${seat}`}>
          {view.points[seat]}
        </text>
        <text class="cs-cap" x="14" y="27">
          YOU
        </text>
        <text
          class="cs-foe"
          x={STAGE.width - 14}
          y="16"
          text-anchor="end"
          data-testid={`castle-rival-points-${seat}`}
        >
          {view.points[rival]}
        </text>
        <text class="cs-cap" x={STAGE.width - 14} y="27" text-anchor="end">
          RIVAL
        </text>
        <text
          class="cs-goal"
          x={LANE_X}
          y="14"
          text-anchor="middle"
          data-testid={`castle-goal-${seat}`}
        >
          {goalLabel(view)}
        </text>
        <text
          class="cs-clock"
          x={LANE_X}
          y="27"
          text-anchor="middle"
          data-testid={`castle-clock-${seat}`}
        >
          {clockText(view.timeLeft)}
        </text>
        <text
          class="cs-foot"
          x={LANE_X}
          y={CANNON_Y + 42}
          text-anchor="middle"
          data-testid={`castle-label-${seat}`}
        >
          {footLabel(view, phase === "countdown", isBot)}
        </text>
      </svg>
    </div>
  );
}
