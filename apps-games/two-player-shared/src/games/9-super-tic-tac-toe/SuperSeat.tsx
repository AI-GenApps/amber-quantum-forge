import type { GestureSink, Point } from "@web-games/two-player-core";
import type { SuperAction, SuperView } from "@web-games/two-player-core/games/9-super-tic-tac-toe";
import { core } from "@web-games/two-player-core/games/9-super-tic-tac-toe";
import { useEffect, useMemo, useRef, useState } from "preact/hooks";
import type { SeatProps } from "../../catalog";
import { useSeatSink } from "../../input";
import { TurnPrompt } from "../../layout";
import { seatName, turnText } from "../../shell/seats";
import { Callout } from "./Callout";
import {
  type CellRef,
  cellAtPoint,
  cellLabel,
  cellScreenCentre,
  positionName,
  superLayout,
} from "./layout";
import { SuperBoard } from "./SuperBoard";
import "./superTicTacToe.css";
import { fill } from "../../i18n";
import { seatText } from "../../shell/messages/seats";
import { winText } from "../../shell/seats";
import { text } from "./messages";

const keyOf = (ref: CellRef): string => `${ref.board}:${ref.cell}`;

/** The legal cells of the seat to move, as "board:cell" keys. */
export const legalKeys = (view: SuperView): ReadonlySet<string> =>
  new Set((core.legalActions?.(view, view.turn) ?? []).map(keyOf));

export const statusText = (
  seat: SuperView["you"],
  view: SuperView,
  phase: SeatProps["phase"],
  isBot: boolean,
  mode: SeatProps["mode"],
): string => {
  if (view.winner !== null) {
    if (view.winner === "draw") return seatText.draw;
    if (view.winner === seat && view.line) return text.threeRow;
    return winText(mode, view.winner);
  }
  if (phase !== "playing") return text.getReady;
  if (view.turn !== seat) return turnText(mode, seat, view.turn);
  if (isBot) return text.botThinking;
  return view.forced === null
    ? text.anyBoard
    : fill(text.forced, { board: positionName(view.forced) });
};

interface Aim {
  readonly at: CellRef | null;
  readonly legal: boolean;
  readonly point: Point;
}

/** One seat of Super Tic Tac Toe: the whole grid upright, press, slide and release to place. */
export function SuperSeat(props: SeatProps<SuperView, SuperAction>) {
  const { seat, view, phase, isBot, mode, submit, feel, size, reducedMotion } = props;
  const layout = useMemo(() => superLayout(size), [size]);
  const mine = view.turn === seat && view.winner === null;
  const enabled = mine && phase === "playing" && !isBot;
  const legal = useMemo(() => (enabled ? legalKeys(view) : new Set<string>()), [enabled, view]);
  const [aim, setAim] = useState<Aim | null>(null);

  // The finger lives in a ref: the shell redraws the seat every frame with a fresh view, which
  // rebuilds the sink, and a press must survive that until the finger lifts.
  const finger = useRef<number | null>(null);
  const sink = useMemo<GestureSink | null>(() => {
    if (!enabled) return null;
    const aimAt = (point: Point): Aim => {
      const at = cellAtPoint(layout, point);
      return { at, legal: at !== null && legal.has(keyOf(at)), point };
    };
    return {
      down(id, point) {
        if (finger.current !== null) return;
        finger.current = id;
        setAim(aimAt(point));
      },
      move(id, point) {
        if (id === finger.current) setAim(aimAt(point));
      },
      up(id, point) {
        if (id !== finger.current) return;
        finger.current = null;
        setAim(null);
        const at = cellAtPoint(layout, point);
        if (at !== null && legal.has(keyOf(at))) submit({ board: at.board, cell: at.cell });
      },
      cancel(id) {
        if (id !== finger.current) return;
        finger.current = null;
        setAim(null);
      },
    };
  }, [enabled, layout, legal, submit]);
  useSeatSink(sink);
  useEffect(() => {
    if (!enabled) setAim(null);
  }, [enabled]);

  // One seat plays the sound and sparks for every mark, whoever placed it.
  const moves = useRef(view.moves);
  const owned = useRef(view.owners.filter((o) => o === "p1" || o === "p2").length);
  useEffect(() => {
    const before = moves.current;
    const ownedBefore = owned.current;
    moves.current = view.moves;
    owned.current = view.owners.filter((o) => o === "p1" || o === "p2").length;
    if (seat !== "p1" || view.moves <= before || view.last === null) return;
    const at = cellScreenCentre(layout, view.last.board, view.last.cell);
    feel.emit("tap", { seat: "p1", x: at.x, y: at.y });
    if (owned.current > ownedBefore) feel.emit("score", { seat: "p1", x: at.x, y: at.y });
  }, [seat, view, layout, feel]);

  const keys = enabled ? [...legal] : [];
  return (
    <div
      class={`sttt sttt--${seat}${enabled || phase !== "playing" ? "" : " sttt--waiting"}${
        reducedMotion ? " sttt--still" : ""
      }`}
      data-testid={`sttt-${seat}`}
      data-turn={view.turn}
      data-moves={view.moves}
      data-enabled={enabled ? "true" : "false"}
      data-forced={view.forced === null ? "free" : String(view.forced)}
    >
      <TurnPrompt
        class="sttt__status"
        data-testid={`sttt-status-${seat}`}
        style={{ top: `${layout.statusTop}px` }}
      >
        <span class="sttt__chip" aria-hidden="true" />
        {mode === "friend" ? <span class="sttt__name">{seatName(seat)}</span> : null}
        <span class="sttt__say">{statusText(seat, view, phase, isBot, mode)}</span>
      </TurnPrompt>
      <SuperBoard layout={layout} view={view} seat={seat} aim={aim} testId={`sttt-board-${seat}`} />
      {aim?.at ? (
        <Callout
          layout={layout}
          seat={seat}
          point={aim.point}
          label={cellLabel(aim.at)}
          legal={aim.legal}
          testId={`sttt-callout-${seat}`}
        />
      ) : null}
      {/* Touch goes through the seat zone; these buttons are the keyboard and screen reader route. */}
      <div class="sttt__sr">
        {keys.map((key) => {
          const [board = 0, cell = 0] = key.split(":").map(Number);
          return (
            <button
              key={key}
              type="button"
              data-testid={`sttt-cell-${seat}-${board}-${cell}`}
              aria-label={fill(text.placeIn, { cell: cellLabel({ board, cell }) })}
              onClick={() => submit({ board, cell })}
            />
          );
        })}
      </div>
    </div>
  );
}
