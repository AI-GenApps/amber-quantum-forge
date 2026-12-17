import {
  type CheckersAction,
  type CheckersView,
  core as checkersCore,
} from "@web-games/two-player-core/games/45-checkers";
import { useEffect, useMemo, useRef } from "preact/hooks";
import type { SeatProps } from "../../catalog";
import { useSeatSink } from "../../input";
import { sideName } from "../../shell/SeatOverlay";
import { Board } from "./Board";
import { checkersLayout, columnIn, rowIn, rowOf, squareCentre, squareOrigin } from "./geometry";
import { useCheckersInput } from "./useCheckersInput";
import "./checkers.css";

const count = (view: CheckersView, seat: "p1" | "p2"): number =>
  view.squares.filter((piece) => (seat === "p1" ? piece === 1 || piece === 2 : piece >= 3)).length;

const isJumpHop = (hop: CheckersAction): boolean => Math.abs(rowOf(hop.to) - rowOf(hop.from)) === 2;

const statusText = (props: SeatProps<CheckersView, CheckersAction>, forced: boolean): string => {
  const { view, phase, isBot, mode, seat } = props;
  if (phase === "countdown") return "Get ready";
  if (view.winner === "draw") return "Draw";
  if (view.winner !== null) {
    if (view.winner === seat) return "You win!";
    return mode === "bot" && seat === "p1" ? "Bot wins" : "They win";
  }
  const mine = view.turn === seat;
  if (isBot) return mine ? "Thinking..." : "Waiting";
  if (mine) return view.chain !== null ? "Keep jumping" : forced ? "You must capture" : "Your move";
  return mode === "bot" ? "Bot's turn" : "Their turn";
};

/** One seat of Checkers: the whole board upright, select a piece then a dot, or slide a piece onto a dot. */
export function CheckersSeat(props: SeatProps<CheckersView, CheckersAction>) {
  const { seat, view, phase, isBot, submit, feel, size, reducedMotion, mode } = props;
  const layout = useMemo(() => checkersLayout(size, seat === "p2"), [size, seat]);
  const mine = view.turn === seat && view.winner === null;
  const enabled = mine && phase === "playing" && !isBot;
  const hops = useMemo(
    () => (enabled ? (checkersCore.legalActions?.(view, seat) ?? []) : []),
    [view, seat, enabled],
  );
  const picker = useCheckersInput({ hops, chain: view.chain, layout, enabled, submit });
  useSeatSink(picker.sink);

  // One seat plays the sound and sparks for every hop, whoever made it.
  const before = useRef({ plies: view.plies, squares: view.squares });
  useEffect(() => {
    const prev = before.current;
    before.current = { plies: view.plies, squares: view.squares };
    if (seat !== "p1" || view.plies <= prev.plies || view.last === null) return;
    const at = squareCentre(layout, view.last.to);
    const crowned =
      (view.squares[view.last.to] ?? 0) % 2 === 0 && (prev.squares[view.last.from] ?? 0) % 2 === 1;
    feel.emit(crowned ? "score" : view.last.captured >= 0 ? "hit" : "tap", {
      seat,
      x: at.x,
      y: at.y,
    });
  }, [seat, view, layout, feel]);

  const forced = hops.length > 0 && hops.every(isJumpHop);
  const keys = new Set([...picker.movable, ...picker.targets]);
  const label = sideName(mode, seat);
  return (
    <div
      class={`ck ck--${seat}${enabled || phase !== "playing" ? "" : " ck--waiting"}`}
      data-testid={`ck-${seat}`}
      data-turn={view.turn}
      data-plies={view.plies}
      data-enabled={enabled ? "true" : "false"}
    >
      <p
        class="ck__status"
        data-testid={`ck-status-${seat}`}
        style={{ top: `${layout.statusTop}px` }}
      >
        <span class="ck__chip" aria-hidden="true" />
        <span class="ck__name">{label}</span>
        <span class="ck__say">{statusText(props, forced)}</span>
        <span class="ck__count" data-testid={`ck-count-${seat}`}>
          {count(view, seat)} v {count(view, seat === "p1" ? "p2" : "p1")}
        </span>
      </p>
      <Board
        view={view}
        layout={layout}
        active={picker.active}
        targets={picker.targets}
        movable={enabled ? picker.movable : new Set()}
        hover={picker.hover}
        animate={!reducedMotion}
        testId={`ck-board-${seat}`}
      />
      {/* Touch goes through the seat zone; these buttons are the keyboard and screen reader route. */}
      <div class="ck__squares">
        {enabled &&
          [...keys].map((square) => (
            <button
              key={square}
              type="button"
              class="ck__sq"
              data-testid={`ck-sq-${seat}-${square}`}
              aria-label={`${picker.targets.includes(square) ? "Move to" : "Pick"} row ${rowIn(layout, square) + 1}, column ${columnIn(layout, square) + 1}`}
              style={{
                left: `${squareOrigin(layout, square).x}px`,
                top: `${squareOrigin(layout, square).y}px`,
                width: `${layout.cell}px`,
                height: `${layout.cell}px`,
              }}
              onClick={() => picker.pick(square)}
            />
          ))}
      </div>
    </div>
  );
}
