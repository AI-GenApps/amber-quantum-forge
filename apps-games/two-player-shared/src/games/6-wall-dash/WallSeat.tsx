import type { GestureSink, Point, Seat } from "@web-games/two-player-core";
import {
  canPlaceWall,
  type Orient,
  pawnMoves,
  type WallAction,
  type WallDashAction,
  type WallDashView,
} from "@web-games/two-player-core/games/6-wall-dash";
import { useEffect, useMemo, useRef, useState } from "preact/hooks";
import type { SeatProps } from "../../catalog";
import { useSeatSink } from "../../input";
import { TurnPrompt } from "../../layout";
import { opponentName, seatName, turnText } from "../../shell/seats";
import {
  anchorAt,
  cellBox,
  centreOf,
  flipAnchor,
  nearBoard,
  shownCell,
  wallBox,
  wallClashes,
  wallLayout,
} from "./layout";
import { type Ghost, WallBoard } from "./WallBoard";
import { type Mode, WallTray } from "./WallTray";
import "./wallDash.css";
import { fill } from "../../i18n";
import { seatText } from "../../shell/messages/seats";
import { winText } from "../../shell/seats";
import { text } from "./messages";

const NOTICE_MS = 1700;

const statusText = (props: SeatProps<WallDashView, WallDashAction>, mine: boolean): string => {
  const { view, phase, isBot, mode, seat } = props;
  if (phase === "countdown") return text.getReady;
  if (view.winner === "draw") return text.equal;
  if (view.winner !== null) {
    if (view.winner === seat) return text.goal;
    return view.endedBy === "stall"
      ? fill(text.shorter, { name: opponentName(mode, seat) })
      : winText(mode, view.winner);
  }
  if (isBot) return mine ? text.thinking : text.waiting;
  if (mine) return seatText.yourMove;
  return turnText(mode, seat, view.turn);
};

/** Why a wall may not go there, in a few words; null when it may. */
const refusal = (view: WallDashView, seat: Seat, wall: WallAction): string | null => {
  if (view.wallsLeft[seat] === 0) return text.noWalls;
  if (wallClashes(view.walls, wall.orient, wall.row, wall.col)) return text.overlap;
  return canPlaceWall(view, seat, wall) ? null : text.path;
};

/** One seat of Wall Dash: the whole board upright, a Step or Wall switch and the wall supply. */
export function WallSeat(props: SeatProps<WallDashView, WallDashAction>) {
  const { seat, view, phase, isBot, submit, feel, size, reducedMotion } = props;
  const layout = useMemo(() => wallLayout(size, props.online === true), [size, props.online]);
  const mine = view.turn === seat && view.winner === null;
  const enabled = mine && phase === "playing" && !isBot;
  const [mode, setMode] = useState<Mode>("step");
  const [orient, setOrient] = useState<Orient>("flat");
  const [ghost, setGhost] = useState<Ghost | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const live = useRef({ view, orient, submit, layout });
  live.current = { view, orient, submit, layout };

  const steps = useMemo(
    () => (enabled && mode === "step" ? pawnMoves(view, seat) : []),
    [enabled, mode, view, seat],
  );

  const sink = useMemo<GestureSink | null>(() => {
    if (!enabled || mode !== "wall") return null;
    let finger: number | null = null;
    /** The wall under a finger, or null once the finger has left the board. */
    const aim = (point: Point) => {
      const { layout: l, view: v, orient: o } = live.current;
      if (!nearBoard(l, point)) return null;
      const shown = anchorAt(l, point);
      const core = flipAnchor(seat, shown);
      const action: WallAction = { kind: "wall", orient: o, row: core.row, col: core.col };
      const why = refusal(v, seat, action);
      return { shown, action, why };
    };
    const show = (point: Point): void => {
      const target = aim(point);
      setGhost(
        target === null
          ? null
          : { orient: live.current.orient, at: target.shown, legal: target.why === null },
      );
    };
    return {
      down(id, point) {
        if (finger !== null) return;
        finger = id;
        show(point);
      },
      move(id, point) {
        if (id === finger) show(point);
      },
      up(id, point) {
        if (id !== finger) return;
        finger = null;
        setGhost(null);
        const target = aim(point);
        if (target === null) return;
        if (target.why !== null) setNotice(target.why);
        else live.current.submit(target.action);
      },
      cancel(id) {
        if (id !== finger) return;
        finger = null;
        setGhost(null);
      },
    };
  }, [enabled, mode, seat]);
  useSeatSink(sink);

  // A turn belongs to one seat: when it ends, the switch goes back to Step.
  useEffect(() => {
    if (!enabled) {
      setMode("step");
      setGhost(null);
    }
  }, [enabled]);

  useEffect(() => {
    if (notice === null) return undefined;
    const timer = setTimeout(() => setNotice(null), NOTICE_MS);
    return () => clearTimeout(timer);
  }, [notice]);

  // One seat plays the sound and sparks for every action, whoever took it.
  const turns = view.turns.p1 + view.turns.p2;
  const seen = useRef(turns);
  useEffect(() => {
    const before = seen.current;
    seen.current = turns;
    if (seat !== "p1" || turns <= before || view.last === null) return;
    const { action } = view.last;
    const where =
      action.kind === "move"
        ? centreOf(cellBox(layout, shownCell("p1", action.to)))
        : centreOf(wallBox(layout, action.orient, action));
    feel.emit("tap", { seat: "p1", x: where.x, y: where.y });
  }, [seat, turns, view, layout, feel]);

  const say = notice ?? statusText(props, mine);
  return (
    <div
      data-docked={(props.online === true && layout.trayLeft > size.width / 2) || undefined}
      class={`wd wd--${seat}${enabled || phase !== "playing" ? "" : " wd--waiting"}${reducedMotion ? " wd--still" : ""}`}
      data-testid={`wd-${seat}`}
      data-turn={view.turn}
      data-turns={turns}
      data-enabled={enabled ? "true" : "false"}
      data-mode={mode}
    >
      <TurnPrompt
        class={`wd__status${notice ? " wd__status--notice" : ""}`}
        data-testid={`wd-status-${seat}`}
        style={{ top: `${layout.statusTop}px` }}
      >
        {props.online !== true && <span class="wd__chip" aria-hidden="true" />}
        {props.online !== true && props.mode === "friend" ? (
          <span class="wd__name">{seatName(seat)}</span>
        ) : null}
        <span class="wd__say">{say}</span>
      </TurnPrompt>
      <WallBoard
        view={view}
        seat={seat}
        layout={layout}
        steps={steps}
        onStep={(to) => submit({ kind: "move", to })}
        ghost={ghost}
        animate={!reducedMotion}
        testId={`wd-board-${seat}`}
      />
      <WallTray
        seat={seat}
        mode={mode}
        orient={orient}
        wallsLeft={view.wallsLeft[seat]}
        enabled={enabled}
        top={layout.trayTop}
        left={layout.trayLeft}
        width={layout.trayWidth}
        onMode={setMode}
        onOrient={setOrient}
      />
    </div>
  );
}
