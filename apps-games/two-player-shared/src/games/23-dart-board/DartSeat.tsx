import type { GestureSink } from "@web-games/two-player-core";
import type { DartAction, DartView } from "@web-games/two-player-core/games/23-dart-board";
import { MAX_ROUNDS } from "@web-games/two-player-core/games/23-dart-board";
import { useEffect, useMemo, useRef } from "preact/hooks";
import type { SeatProps } from "../../catalog";
import { useSeatSink } from "../../input";
import { GameHint, GameScore, TurnPrompt } from "../../layout";
import { opponentName, sideName } from "../../shell/seats";
import { Board, Wall } from "./Board";
import { boxOf, dragOffset, originOf, seatPointOf, toPicture, VIEW_H, VIEW_W } from "./geometry";
import { Band } from "./Hud";
import { feelOf, statusText } from "./labels";
import { Popup, Sight, StuckDart } from "./Marks";
import "./dartBoard.css";
import { fill } from "../../i18n";
import { text } from "./messages";

/**
 * One seat of Dart Board: the board upright in this seat's frame (the shell turns the top copy).
 * The seat to throw presses anywhere and drags to move the sight, then lifts to throw; the other
 * seat watches the board and a faint ring where the rival is aiming. One finger.
 */
export function DartSeat({
  seat,
  view,
  phase,
  mode,
  submit,
  feel,
  isBot,
  size,
  reducedMotion,
}: SeatProps<DartView, DartAction>) {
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

  // Each landed dart gets one sound and spark, from the seat of the player who threw it, or from
  // the player's seat when the bot threw.
  const shown = useRef(view.lastThrow?.index ?? -1);
  useEffect(() => {
    const dart = view.lastThrow;
    const before = shown.current;
    shown.current = dart?.index ?? -1;
    if (!dart || dart.index <= before) return;
    const now = latest.current;
    const mine = dart.seat === now.seat;
    if (now.isBot || (!mine && now.mode !== "bot")) return;
    const at = seatPointOf(boxOf(svg.current, now.size), toPicture(dart), originOf(svg.current));
    now.feel.emit(feelOf(dart), { seat: now.seat, ...at });
  }, [view.lastThrow]);

  const last = view.lastThrow;
  const showLast = last !== null && view.phase !== "aim";
  const voided = view.turnDarts.some((dart) => dart.bust);
  const rival = seat === "p1" ? "p2" : "p1";
  const status = statusText(view, playing, isBot, mode, seat);
  const result = view.winner === null ? "none" : view.winner === view.you ? "won" : "lost";
  return (
    <div
      class={`db-seat db-seat--${seat}${live ? " db-seat--live" : ""}`}
      data-testid={`dartboard-${seat}`}
      data-phase={phase}
      data-turn={view.yourTurn ? "yours" : "rival"}
      data-result={result}
      data-reduced={reducedMotion ? "true" : "false"}
    >
      <svg
        ref={svg}
        class="db-svg"
        viewBox={`0 0 ${VIEW_W} ${VIEW_H}`}
        preserveAspectRatio="xMidYMid meet"
        role="img"
        aria-label={fill(text.board, { points: view.remaining[view.you] })}
      >
        <Wall />
        <Board />
        {view.turnDarts.map((dart) => (
          <StuckDart
            key={dart.index}
            dart={dart}
            fresh={showLast && dart === last}
            still={reducedMotion}
            voided={voided}
          />
        ))}
        {view.sight && playing ? <Sight at={view.sight} own /> : null}
        {view.rivalSight && playing ? <Sight at={view.rivalSight} own={false} /> : null}
        {showLast && last ? <Popup dart={last} mine={last.seat === view.you} /> : null}
        <Band view={view} />
      </svg>
      <GameScore
        label={sideName(mode, seat)}
        value={view.remaining[view.you]}
        data-testid={`remaining-${view.you}`}
        data-value={view.remaining[view.you]}
      />
      <GameScore
        corner="right"
        label={opponentName(mode, seat)}
        value={view.remaining[rival]}
        data-testid={`remaining-${rival}`}
        data-value={view.remaining[rival]}
      />
      <TurnPrompt data-testid="round-label">
        {view.sudden
          ? text.sudden
          : fill(text.round, { n: Math.min(MAX_ROUNDS, view.round), total: MAX_ROUNDS })}
        {view.turnDarts.length > 0 && !view.sudden ? (
          <span class="db-turn-total" data-testid="turn-total">
            {view.turnDarts.some((dart) => dart.bust)
              ? text.turnLost
              : fill(text.turn, { points: view.turnScore })}
          </span>
        ) : null}
      </TurnPrompt>
      <GameHint class={view.yourTurn ? "" : "duo-hud--keep"} data-testid={`status-${view.you}`}>
        {status}
      </GameHint>
    </div>
  );
}
