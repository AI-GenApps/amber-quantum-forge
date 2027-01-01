import type { GestureSink } from "@web-games/two-player-core";
import {
  type BowAction,
  type BowView,
  type Disc,
  ROWS,
} from "@web-games/two-player-core/games/50-bow-rush";
import { useEffect, useMemo, useRef } from "preact/hooks";
import type { SeatProps } from "../../catalog";
import { useSeatSink } from "../../input";
import { GameHint, GameScore } from "../../layout";
import { opponentName } from "../../shell/seats";
import {
  BOW_Y,
  boxOf,
  laneXFromSeat,
  originOf,
  rowY,
  seatPointOf,
  VIEW_H,
  VIEW_W,
} from "./geometry";
import { Hud } from "./Hud";
import { ArrowShape, Bow, LaneBackdrop, POP_LIFE, Pop, TargetDisc } from "./LaneArt";
import { statusText } from "./status";
import "./bowRush.css";
import { fill } from "../../i18n";
import { text } from "./messages";

interface PopMark {
  readonly x: number;
  readonly y: number;
  readonly tick: number;
  readonly gold: boolean;
}

/**
 * One seat of Bow Rush: its own lane drawn upright (the shell turns the top copy). One finger per
 * seat: press and slide to move the bow, hold for the draw ring to fill, lift to fire. A second
 * finger in the same half is ignored.
 */
export function BowSeat({
  seat,
  view,
  phase,
  mode,
  submit,
  feel,
  isBot,
  size,
  reducedMotion,
}: SeatProps<BowView, BowAction>) {
  const playing = phase === "playing";
  const svg = useRef<SVGSVGElement>(null);
  const latest = useRef({ size, feel, seat, isBot });
  latest.current = { size, feel, seat, isBot };

  const sink = useMemo<GestureSink | null>(() => {
    if (isBot) return null;
    let active: number | null = null;
    const slide = (x: number): void => {
      const { size: now } = latest.current;
      const element = svg.current;
      submit({ type: "draw", x: laneXFromSeat(x, boxOf(element, now), originOf(element)) });
    };
    return {
      down: (id, point) => {
        if (active !== null) return;
        active = id;
        slide(point.x);
      },
      move: (id, point) => {
        if (id === active) slide(point.x);
      },
      up: (id) => {
        if (id !== active) return;
        active = null;
        submit({ type: "release" });
      },
      cancel: (id) => {
        if (id !== active) return;
        active = null;
        submit({ type: "cancel" });
      },
    };
  }, [isBot, submit]);
  useSeatSink(sink);

  // What changed since the last frame: popped discs, a shot leaving, a fizzle. Bot seats show the
  // art but stay quiet, so the player's phone does not buzz for the bot's shots.
  const seen = useRef<{ discs: readonly Disc[]; arrow: boolean; hits: number; locked: boolean }>({
    discs: view.discs,
    arrow: view.arrow !== null,
    hits: view.hits,
    locked: view.locked,
  });
  const pops = useRef<PopMark[]>([]);
  useEffect(() => {
    const before = seen.current;
    const now = latest.current;
    const spot = (x: number, y: number) =>
      seatPointOf(boxOf(svg.current, now.size), x, y, originOf(svg.current));
    for (const disc of view.discs) {
      const was = before.discs.find((d) => d.row === disc.row);
      if (!was?.alive || disc.alive) continue;
      const gold = ROWS[disc.row]?.gold ?? false;
      pops.current.push({ x: was.x, y: rowY(disc.row), tick: view.tick, gold });
      if (!now.isBot) {
        now.feel.emit(gold ? "score" : "hit", { seat: now.seat, ...spot(was.x, rowY(disc.row)) });
      }
    }
    if (!now.isBot) {
      if (view.arrow && !before.arrow) {
        now.feel.emit("tap", { seat: now.seat, ...spot(view.bowX, BOW_Y) });
      }
      const gone = !view.arrow && before.arrow && view.hits === before.hits;
      if (gone || (view.locked && !before.locked)) now.feel.emit("miss");
    }
    pops.current = pops.current.filter((pop) => view.tick - pop.tick < POP_LIFE);
    seen.current = {
      discs: view.discs,
      arrow: view.arrow !== null,
      hits: view.hits,
      locked: view.locked,
    };
  }, [view.discs, view.arrow, view.hits, view.locked, view.tick, view.bowX]);

  const rival = seat === "p1" ? "p2" : "p1";
  const result = view.winner === null ? "none" : view.winner === view.you ? "won" : "lost";
  return (
    <div
      class={`br-seat br-seat--${seat}`}
      data-testid={`bow-rush-${seat}`}
      data-phase={phase}
      data-result={result}
      data-reduced={reducedMotion ? "true" : "false"}
    >
      <svg
        ref={svg}
        class="br-lane-svg"
        viewBox={`0 0 ${VIEW_W} ${VIEW_H}`}
        preserveAspectRatio="xMidYMid meet"
        role="img"
        aria-label={fill(text.lane, { hit: view.targets[view.you], total: view.goal })}
      >
        <LaneBackdrop seat={seat} />
        {view.discs.map((disc) => (
          <TargetDisc key={disc.row} disc={disc} seat={seat} />
        ))}
        {pops.current.map((pop) => (
          <Pop
            key={`${pop.tick}-${pop.x}-${pop.y}`}
            x={pop.x}
            y={pop.y}
            age={view.tick - pop.tick}
            seat={seat}
            gold={pop.gold}
            still={reducedMotion}
          />
        ))}
        {view.arrow ? (
          <g
            transform={`translate(${view.arrow.x.toFixed(1)} ${(BOW_Y - view.arrow.flown).toFixed(1)})`}
            data-testid={`arrow-${seat}`}
            data-flown={view.arrow.flown.toFixed(0)}
          >
            <ArrowShape />
          </g>
        ) : null}
        <Bow
          x={view.bowX}
          seat={seat}
          drawSteps={view.drawSteps}
          drawing={view.drawing}
          loaded={view.loaded}
          locked={view.locked}
          nocked={view.arrow === null}
          still={reducedMotion}
        />
        <Hud view={view} />
      </svg>
      <GameScore
        label={text.targets}
        value={view.targets[view.you]}
        of={view.goal}
        data-testid={`count-${view.you}`}
      />
      <GameScore
        corner="right"
        label={opponentName(mode, seat)}
        value={view.targets[rival]}
        data-testid={`count-other-${seat}`}
      />
      <GameHint data-testid={`status-${seat}`}>
        {statusText(view, playing, isBot, mode, seat)}
      </GameHint>
    </div>
  );
}
