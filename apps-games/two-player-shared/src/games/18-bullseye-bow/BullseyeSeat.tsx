import type { GestureSink } from "@web-games/two-player-core";
import {
  type BullseyeAction,
  type BullseyeView,
  ENDS,
  WIND_MAX,
} from "@web-games/two-player-core/games/18-bullseye-bow";
import { useEffect, useMemo, useRef } from "preact/hooks";
import type { SeatProps } from "../../catalog";
import { useSeatSink } from "../../input";
import { GameHint, GameScore, TurnPrompt } from "../../layout";
import { opponentName } from "../../shell/seats";
import { boxOf, dragOffset, originOf, seatPointOf, toPicture, VIEW_H, VIEW_W } from "./geometry";
import { Rack } from "./Hud";
import { Popup, Sight, StuckMark } from "./Marks";
import { Board, Valley, Windsock } from "./Scene";
import { statusText } from "./status";
import "./bullseye.css";
import { fill } from "../../i18n";
import { text } from "./messages";

/**
 * One seat of Bullseye Bow: the straw board upright in this seat's frame (the shell turns the top
 * copy). The seat to move presses anywhere and drags to move the sight, then lifts to shoot; the
 * other seat watches the board, the wind and a faint ring where the rival is aiming. One finger.
 */
export function BullseyeSeat({
  seat,
  view,
  phase,
  mode,
  submit,
  feel,
  isBot,
  size,
  reducedMotion,
}: SeatProps<BullseyeView, BullseyeAction>) {
  const playing = phase === "playing";
  const live = playing && view.yourTurn && !isBot;
  const svg = useRef<SVGSVGElement>(null);
  const latest = useRef({ live, size, feel, seat, isBot, mode });
  latest.current = { live, size, feel, seat, isBot, mode };

  const sink = useMemo<GestureSink | null>(() => {
    if (isBot) return null;
    let active: number | null = null;
    let anchor = { x: 0, y: 0 };
    return {
      down: (id, point) => {
        if (active !== null || !latest.current.live) return;
        active = id;
        anchor = point;
        submit({ type: "aim", dx: 0, dy: 0 });
      },
      move: (id, point) => {
        if (id === active) submit({ type: "aim", ...dragOffset(anchor, point) });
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

  // Each landed arrow gets one sound and spark, from the seat of the player who shot it, or from
  // the player's seat when the bot shot.
  const shown = useRef(view.arrows.length);
  useEffect(() => {
    const before = shown.current;
    shown.current = view.arrows.length;
    const arrow = view.arrows[view.arrows.length - 1];
    if (!arrow || view.arrows.length <= before) return;
    const now = latest.current;
    const mine = arrow.seat === now.seat;
    if (now.isBot || (!mine && now.mode !== "bot")) return;
    const at = seatPointOf(boxOf(svg.current, now.size), toPicture(arrow), originOf(svg.current));
    now.feel.emit(arrow.points >= 8 ? "score" : arrow.points > 0 ? "hit" : "miss", {
      seat: now.seat,
      ...at,
    });
  }, [view.arrows]);

  const last = view.arrows[view.arrows.length - 1];
  const showLast = last !== undefined && view.phase !== "aim";
  const rival = seat === "p1" ? "p2" : "p1";
  const status = statusText(view, playing, isBot, mode, seat);
  const result = view.winner === null ? "none" : view.winner === view.you ? "won" : "lost";
  return (
    <div
      class={`bb-seat bb-seat--${seat}${live ? " bb-seat--live" : ""}`}
      data-testid={`bullseye-${seat}`}
      data-phase={phase}
      data-turn={view.yourTurn ? "yours" : "rival"}
      data-result={result}
      data-reduced={reducedMotion ? "true" : "false"}
    >
      <svg
        ref={svg}
        class="bb-svg"
        viewBox={`0 0 ${VIEW_W} ${VIEW_H}`}
        preserveAspectRatio="xMidYMid meet"
        role="img"
        aria-label={fill(text.target, { points: view.totals[view.you] })}
      >
        <Valley />
        <Board />
        {view.arrows.map((arrow) => (
          <StuckMark
            key={arrow.shot}
            arrow={arrow}
            fresh={showLast && arrow === last}
            still={reducedMotion}
          />
        ))}
        {view.sight && playing ? <Sight at={view.sight} own /> : null}
        {view.rivalSight && playing ? <Sight at={view.rivalSight} own={false} /> : null}
        {showLast && last ? <Popup arrow={last} mine={last.seat === view.you} /> : null}
        <Windsock wind={view.wind} max={WIND_MAX} />
        <Rack view={view} />
      </svg>
      <GameScore
        label={text.total}
        value={view.totals[view.you]}
        data-testid={`hud-${view.you}`}
        data-own={view.totals[view.you]}
        data-rival={view.totals[rival]}
      />
      <GameScore
        corner="right"
        label={opponentName(mode, seat)}
        value={view.totals[rival]}
        data-testid={`hud-other-${seat}`}
      />
      <TurnPrompt data-testid="end-label">
        {view.sudden
          ? text.sudden
          : fill(text.end, { n: Math.min(ENDS, Math.max(1, view.end)), total: ENDS })}
      </TurnPrompt>
      <GameHint class={view.yourTurn ? "" : "duo-hud--keep"} data-testid={`status-${view.you}`}>
        {status}
      </GameHint>
    </div>
  );
}
