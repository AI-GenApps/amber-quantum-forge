import type { GestureSink } from "@web-games/two-player-core";
import {
  type ChopAction,
  type Side,
  type TimberView,
  TREE_SEGMENTS,
} from "@web-games/two-player-core/games/57-timber-tap";
import { useEffect, useMemo, useRef, useState } from "preact/hooks";
import type { SeatProps } from "../../catalog";
import { fill } from "../../i18n";
import { useSeatSink } from "../../input";
import { GameHint, GameScore } from "../../layout";
import { opponentName } from "../../shell/seats";
import { BranchArt, Chips, Cutter, FelledLog, Stump, Trunk } from "./Art";
import { text } from "./messages";
import {
  branchList,
  chipSpot,
  felled,
  labelFor,
  rivalOf,
  SCENE,
  SEAT_COLOUR,
  segmentTop,
  showsCrown,
  sideAt,
} from "./scene";
import "./timberTap.css";

/** One seat of Timber Tap: its own tree upright, two big tap pads (left half, right half). */
export function TimberSeat(props: SeatProps<TimberView, ChopAction>) {
  const { seat, view, phase, mode, submit, feel, isBot, size, reducedMotion } = props;
  const rival = rivalOf(seat);
  const [flash, setFlash] = useState<{ side: Side; n: number } | null>(null);
  const width = useRef(size.width);
  width.current = size.width;

  const sink = useMemo<GestureSink | null>(
    () =>
      isBot
        ? null
        : {
            // A thumb on each pad is fine: both feed the core, which holds the chop cap.
            down: (_id, point) => {
              const side = sideAt(point.x, width.current);
              if (submit({ type: "chop", side })) {
                feel.emit("tap", { seat, x: point.x, y: point.y });
                setFlash((now) => ({ side, n: (now?.n ?? 0) + 1 }));
              }
            },
            move: () => undefined,
            up: () => undefined,
            cancel: () => undefined,
          },
    [isBot, submit, feel, seat],
  );
  useSeatSink(sink);

  const mine = view.chopped[seat];
  const stunned = view.stun > 0;
  const hits = useRef(0);
  const wasStunned = useRef(false);
  if (stunned && !wasStunned.current) hits.current += 1;
  wasStunned.current = stunned;
  const hitCount = hits.current;
  const felt = useRef(0);
  useEffect(() => {
    if (hitCount > felt.current) {
      felt.current = hitCount;
      feel.emit("hit", { seat, ...chipSpot(size) });
    }
  }, [hitCount, feel, seat, size]);

  const done = felled(view);
  const label = labelFor(view, phase, isBot, opponentName(mode, seat));
  const state = view.winner === null ? "open" : view.winner === seat ? "won" : "lost";
  const colour = SEAT_COLOUR[seat];
  const swing = reducedMotion ? 0 : mine;

  return (
    <div
      class={`tt tt--${seat} tt--${state}`}
      data-testid={`timber-${seat}`}
      data-state={state}
      data-chopped={mine}
      data-rival-chopped={view.chopped[rival]}
      data-side={view.side}
      data-stun={view.stun}
      data-ready={view.ready ? "true" : "false"}
      data-branches={branchList(view.segments)}
      data-reduced={reducedMotion ? "true" : "false"}
    >
      <svg
        class="tt__scene"
        width={size.width}
        height={size.height}
        viewBox={`0 0 ${SCENE.width} ${SCENE.height}`}
        preserveAspectRatio="xMidYMid meet"
        role="img"
        aria-label={fill(text.tree, {
          chopped: mine,
          total: TREE_SEGMENTS,
          name: opponentName(mode, seat),
          theirs: view.chopped[rival],
        })}
      >
        <rect class="tt__sky" x="0" y="0" width={SCENE.width} height={SCENE.height} />
        <g class="tt__clouds">
          <path
            class="tt__cloud"
            d="M 20 60 q 10 -22 34 -10 q 18 -16 34 6 q 18 2 12 18 h -86 q -10 -4 -6 -14 z"
          />
          <path
            class="tt__cloud tt__cloud--b"
            d="M 250 110 q 8 -18 28 -8 q 16 -12 28 6 q 14 2 10 14 h -72 q -8 -4 -4 -12 z"
          />
        </g>
        <rect class="tt__ground" x="0" y="352" width={SCENE.width} height="48" />
        <rect class="tt__grass" x="0" y="352" width={SCENE.width} height="8" />
        {done ? (
          <FelledLog />
        ) : (
          <g key={reducedMotion ? 0 : mine} class="tt-drop" data-testid={`timber-tree-${seat}`}>
            <Trunk segments={view.segments} crown={showsCrown(view)} />
          </g>
        )}
        <Stump />
        {stunned && !done && !reducedMotion ? (
          <g key={hits.current}>
            <BranchArt ghost y={segmentTop(0)} side={view.side} />
          </g>
        ) : null}
        {flash && !reducedMotion ? <Chips side={flash.side} count={flash.n} /> : null}
        <Cutter
          testId={`timber-cutter-${seat}`}
          side={view.side}
          colour={colour}
          swing={swing}
          dizzy={stunned}
          out={view.winner !== null && view.winner !== seat}
        />
      </svg>
      <div class="tt__pads" aria-hidden="true">
        <div
          key={`l${flash?.side === "left" ? flash.n : 0}`}
          class={`tt__pad tt__pad--left${flash?.side === "left" && !reducedMotion ? " tt__pad--hit" : ""}`}
          data-testid={`timber-pad-left-${seat}`}
        >
          <span>&lsaquo;</span> {/* english: arrows */}
        </div>
        <div
          key={`r${flash?.side === "right" ? flash.n : 0}`}
          class={`tt__pad tt__pad--right${flash?.side === "right" && !reducedMotion ? " tt__pad--hit" : ""}`}
          data-testid={`timber-pad-right-${seat}`}
        >
          <span>&rsaquo;</span> {/* english: arrows */}
        </div>
      </div>
      <GameScore
        label={text.chopped}
        value={mine}
        of={TREE_SEGMENTS}
        data-testid={`timber-count-${seat}`}
      />
      <GameScore
        label={opponentName(mode, seat)}
        value={view.chopped[rival]}
        corner="right"
        data-testid={`timber-rival-${seat}`}
      />
      <GameHint class={`tt__label tt__label--${label.tone}`} data-testid={`timber-label-${seat}`}>
        {label.text}
      </GameHint>
    </div>
  );
}
