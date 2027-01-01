import type { CabAction, CabView } from "@web-games/two-player-core/games/65-cab-dash";
import type { ComponentChild } from "preact";
import { useEffect, useMemo, useRef } from "preact/hooks";
import type { SeatProps } from "../../catalog";
import { fill } from "../../i18n";
import { useSeatSink } from "../../input";
import { GameHint } from "../../layout";
import { Backdrop, Cab, Car, CrashPuff, Finish, Flag, RoadBed, Skid, Tree } from "./CabArt";
import { text } from "./messages";
import {
  CAB_DEPTH,
  CAB_Y,
  depthOfRow,
  HORIZON_Y,
  kmh,
  labelOf,
  laneAt,
  liftOf,
  lookOf,
  markDepths,
  remainingOf,
  roadY,
  rowOpacity,
  SEAT_COLOUR,
  STAGE,
  scaleAt,
  shareOf,
  tiltOf,
  toPixels,
  treeDepths,
  wobbleOf,
} from "./road";
import { makeSwipeSink } from "./swipe";
import "./cabDash.css";

interface Layered {
  readonly depth: number;
  readonly key: string;
  readonly node: ComponentChild;
}

/** Everything standing on the road or beside it, far to near, as one list so it can be sorted. */
const sceneryOf = (view: CabView, still: boolean): Layered[] => {
  const items: Layered[] = [];
  for (const tree of treeDepths(view.own.distance, still)) {
    items.push({
      depth: tree.depth,
      key: `t${tree.n}`,
      node: <Tree depth={tree.depth} side={tree.side} n={tree.n} />,
    });
  }
  for (const mark of markDepths(view.own.distance, view.finish)) {
    items.push({
      depth: mark.depth,
      key: mark.finish ? "finish" : `f${Math.round(view.own.distance + mark.depth - CAB_DEPTH)}`,
      node: mark.finish ? <Finish depth={mark.depth} /> : <Flag depth={mark.depth} />,
    });
  }
  for (const row of view.rows) {
    const depth = depthOfRow(row.dist);
    const at = Math.round(view.own.distance + row.dist);
    const scale = scaleAt(depth);
    for (const lane of row.lanes) {
      items.push({
        depth,
        key: `c${at}:${lane}`,
        node: (
          <Car
            x={laneAt(lane, depth)}
            y={roadY(depth)}
            scale={scale}
            look={lookOf(at, lane)}
            opacity={rowOpacity(row.dist)}
          />
        ),
      });
    }
  }
  return items.sort((a, b) => b.depth - a.depth);
};

/** Depth at which a thing counts as passed: it is drawn over the cab. */
const BEHIND_CAB = 4;

/** One seat of Cab Dash: its own road in perspective, upright; swipe left, right or up. */
export function CabSeat(props: SeatProps<CabView, CabAction>) {
  const { seat, view, phase, submit, feel, mode, isBot, size, reducedMotion } = props;
  const rival = seat === "p1" ? "p2" : "p1";
  const colour = SEAT_COLOUR[seat];

  const sink = useMemo(
    () =>
      isBot
        ? null
        : makeSwipeSink((dir, at) => {
            if (submit({ type: "swipe", seat, dir })) feel.emit("tap", { seat, x: at.x, y: at.y });
          }),
    [isBot, submit, feel, seat],
  );
  useSeatSink(sink);

  // A crash shows in the stumble, so a render that spans several steps cannot miss it.
  const seen = useRef({ tick: -1, stumble: 0 });
  useEffect(() => {
    const before = seen.current;
    seen.current = { tick: view.tick, stumble: view.own.stumble };
    if (before.tick === view.tick || view.tick < before.tick) return;
    if (view.own.stumble > before.stumble) {
      const at = { x: laneAt(view.own.lanePos, CAB_DEPTH), y: CAB_Y - 30 };
      feel.emit("hit", { seat, ...toPixels(at, size, props.online === true) });
    }
  });

  const state =
    view.winner === null
      ? "open"
      : view.winner === "draw"
        ? "draw"
        : view.winner === seat
          ? "won"
          : "lost";
  const label = labelOf(view, seat, phase, isBot, mode);
  const crashed = view.own.stumble > 0;
  const airborne = view.own.air > 0;
  const cabX = laneAt(view.own.lanePos, CAB_DEPTH);
  const items = sceneryOf(view, reducedMotion);
  const behind = items.filter((item) => item.depth >= BEHIND_CAB);
  const passed = items.filter((item) => item.depth < BEHIND_CAB);
  const remaining = remainingOf(view);

  return (
    <div
      class={`cd cd--${seat} cd--${state}${crashed ? " cd--crashed" : ""}`}
      data-testid={`cd-${seat}`}
      data-state={state}
      data-lane={view.own.lane}
      data-lane-pos={view.own.lanePos.toFixed(2)}
      data-air={view.own.air}
      data-stumble={view.own.stumble}
      data-distance={Math.floor(view.own.distance)}
      data-rows={view.rows.length}
      data-reduced={reducedMotion ? "true" : "false"}
    >
      <svg
        class="cd__stage"
        width={size.width}
        height={size.height}
        viewBox={`0 0 ${STAGE.width} ${STAGE.height}`}
        preserveAspectRatio={props.online === true ? "xMidYMax meet" : "xMidYMax slice"}
        role="img"
        aria-label={fill(text.cab, { lane: view.own.lane + 1, metres: remaining })}
      >
        <Backdrop />
        {props.online === true && (
          <rect class="cd-grass" x="-200%" y={HORIZON_Y} width="500%" height={STAGE.height} />
        )}
        <RoadBed distance={view.own.distance} still={reducedMotion} />
        {behind.map((item) => (
          <g key={item.key}>{item.node}</g>
        ))}
        {crashed && !reducedMotion ? <Skid x={cabX} /> : null}
        <Cab
          testId={`cd-cab-${seat}`}
          x={cabX}
          lift={reducedMotion ? 0 : liftOf(view.own.air)}
          tilt={
            reducedMotion
              ? 0
              : tiltOf(view.own.lanePos, view.own.lane) + wobbleOf(view.own.stumble, reducedMotion)
          }
          colour={colour}
          crashed={crashed}
        />
        {crashed && !reducedMotion ? <CrashPuff x={cabX} stumble={view.own.stumble} /> : null}
        {passed.map((item) => (
          <g key={item.key}>{item.node}</g>
        ))}
      </svg>
      <div class="cd__track" aria-hidden="true" data-testid={`cd-track-${seat}`}>
        <span
          class="cd__dot cd__dot--rival"
          data-testid={`cd-dot-rival-${seat}`}
          style={{
            left: `${shareOf(view.rival.distance, view.finish) * 100}%`,
            background: SEAT_COLOUR[rival],
          }}
        />
        <span
          class="cd__dot"
          data-testid={`cd-dot-own-${seat}`}
          style={{ left: `${shareOf(view.own.distance, view.finish) * 100}%`, background: colour }}
        />
        <span class="cd__goal" />
      </div>
      <p class="duo-hud duo-hud--score duo-hud--left">
        <strong class="duo-hud__value" data-testid={`cd-remain-${seat}`}>
          {remaining}
          <small class="duo-hud__label"> {text.toGo}</small>
        </strong>
      </p>
      <p class="duo-hud duo-hud--score duo-hud--right" data-testid={`cd-speed-${seat}`}>
        {/* english: a unit symbol */}
        {kmh(view.own.speed)} km/h
      </p>
      <GameHint
        class={`cd__label--${label.tone}`}
        data-testid={`cd-label-${seat}`}
        data-airborne={airborne ? "true" : "false"}
      >
        {label.text}
      </GameHint>
    </div>
  );
}
