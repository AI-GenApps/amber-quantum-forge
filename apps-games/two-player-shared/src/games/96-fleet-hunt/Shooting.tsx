import type { GestureSink, Point, Seat } from "@web-games/two-player-core";
import {
  type FleetHuntAction,
  type FleetHuntView,
  GRID,
} from "@web-games/two-player-core/games/96-fleet-hunt";
import { useEffect, useMemo, useRef, useState } from "preact/hooks";
import { fill } from "../../i18n";
import { useSeatSink } from "../../input";
import {
  type Box,
  BUTTON,
  cellAtPoint,
  cellName,
  cellShort,
  type FleetLayout,
  primaryButtonBox,
} from "./layout";
import { text } from "./messages";
import { Sea } from "./Sea";

export interface ShootingProps {
  seat: Seat;
  view: FleetHuntView;
  layout: FleetLayout;
  /** Who owns the sea being fired at: "Red", "Blue" or "Bot". */
  opponent: string;
  /** True when this seat may aim and fire now. */
  enabled: boolean;
  animate: boolean;
  submit(action: FleetHuntAction): boolean;
}

const px = (b: Box) => ({
  left: `${b.x}px`,
  top: `${b.y}px`,
  width: `${b.w}px`,
  height: `${b.h}px`,
});

/** Shooting: aim a crosshair on the rival's sea, press Fire; a small map of your fleet sits beside it. */
export function Shooting({
  seat,
  view,
  layout,
  opponent,
  enabled,
  animate,
  submit,
}: ShootingProps) {
  const [aim, setAim] = useState<number | null>(null);
  const [swapped, setSwapped] = useState(false);
  const [loupe, setLoupe] = useState<Point | null>(null);
  const fired = useMemo(() => new Set(view.shots.map((s) => s.cell)), [view.shots]);
  const live = useRef({ fired, layout });
  live.current = { fired, layout };

  const aiming = enabled && !swapped;
  const sink = useMemo<GestureSink | null>(() => {
    if (!aiming) return null;
    let finger: number | null = null;
    const point = (p: Point): void => {
      const { layout: l, fired: done } = live.current;
      const cell = cellAtPoint(l, p);
      if (cell !== null && !done.has(cell)) setAim(cell);
      setLoupe(p);
    };
    return {
      down(id, p) {
        if (finger !== null) return;
        finger = id;
        point(p);
      },
      move(id, p) {
        if (id === finger) point(p);
      },
      up(id) {
        if (id !== finger) return;
        finger = null;
        setLoupe(null);
      },
      cancel(id) {
        if (id !== finger) return;
        finger = null;
        setLoupe(null);
      },
    };
  }, [aiming]);
  useSeatSink(sink);

  useEffect(() => {
    setAim(null);
    setLoupe(null);
    if (enabled) setSwapped(false);
  }, [enabled]);

  // A cell that has been fired at cannot stay aimed at.
  const aimed = aim !== null && !fired.has(aim) ? aim : null;
  const newest = view.last?.shot.cell ?? null;
  const mine = view.last?.seat === seat;
  const l = layout;
  const fire: Box = primaryButtonBox(l);
  const miniBox: Box = {
    x: l.trayTop === undefined ? l.sideLeft : l.gridLeft,
    y: l.trayTop === undefined ? l.gridTop : l.trayTop + 8,
    w: l.mini * GRID,
    h: l.mini * GRID,
  };

  const main = swapped ? (
    <Sea
      kind="own"
      seat={seat}
      cell={l.cell}
      fleet={view.fleet}
      shots={view.incoming}
      newest={mine ? null : newest}
      animate={animate}
      testId={`fh-sea-${seat}`}
    />
  ) : (
    <Sea
      kind="target"
      seat={seat}
      cell={l.cell}
      shots={view.shots}
      sunk={view.sunk}
      aim={aimed}
      newest={mine ? newest : null}
      animate={animate}
      testId={`fh-sea-${seat}`}
    />
  );
  const mini = swapped ? (
    <Sea
      kind="target"
      seat={seat}
      cell={l.mini}
      shots={view.shots}
      sunk={view.sunk}
      animate={false}
      testId={`fh-mini-${seat}`}
    />
  ) : (
    <Sea
      kind="own"
      seat={seat}
      cell={l.mini}
      fleet={view.fleet}
      shots={view.incoming}
      animate={false}
      testId={`fh-mini-${seat}`}
    />
  );
  const lift = loupe ? { x: loupe.x, y: Math.max(l.cell * 1.3, loupe.y - l.cell * 2) } : null;
  const hover = loupe ? cellAtPoint(l, loupe) : null;

  return (
    <div
      class="fh-shoot"
      data-testid={`fh-shoot-${seat}`}
      data-aim={aimed ?? ""}
      data-view={swapped ? "own" : "target"}
      data-shots={view.shots.length}
    >
      <div class="fh__abs" style={{ left: `${l.gridLeft}px`, top: `${l.gridTop}px` }}>
        {main}
      </div>
      {/* Touch goes through the seat zone; these buttons are the keyboard and screen reader route. */}
      {aiming
        ? Array.from({ length: GRID * GRID }, (_, cell) =>
            fired.has(cell) ? null : (
              <button
                key={cell}
                type="button"
                class="fh-key"
                aria-label={fill(text.aimAt, { cell: cellName(cell) })}
                data-testid={`fh-key-${seat}-${cell}`}
                style={{
                  left: `${l.gridLeft + (cell % GRID) * l.cell}px`,
                  top: `${l.gridTop + Math.floor(cell / GRID) * l.cell}px`,
                  width: `${l.cell}px`,
                  height: `${l.cell}px`,
                }}
                onClick={() => setAim(cell)}
              />
            ),
          )
        : null}
      {lift && hover !== null ? (
        <div
          class="fh-loupe"
          data-testid={`fh-loupe-${seat}`}
          style={{ left: `${lift.x}px`, top: `${lift.y}px` }}
        >
          {cellShort(hover)}
        </div>
      ) : null}
      <button
        type="button"
        class="fh-mini"
        style={px(miniBox)}
        aria-label={swapped ? fill(text.back, { name: opponent }) : text.openMine}
        data-testid={`fh-swap-${seat}`}
        onClick={() => setSwapped(!swapped)}
      >
        {mini}
        <span class="fh-mini__tag">{swapped ? opponent : text.mine}</span>
      </button>
      <p
        class="fh-aimline"
        data-testid={`fh-aimline-${seat}`}
        style={{
          left: `${l.sideLeft}px`,
          top: `${l.trayTop === undefined ? l.gridTop + l.mini * GRID + 10 : l.trayTop + 12}px`,
          width: `${l.sideWidth}px`,
        }}
      >
        {aimed !== null
          ? fill(text.aim, { cell: cellShort(aimed) })
          : enabled
            ? text.tapSea
            : fill(text.sunk, { count: view.sunk.length })}
      </p>
      <button
        type="button"
        class="fh-btn fh-btn--go"
        style={{ ...px(fire), height: `${BUTTON}px` }}
        disabled={!enabled || aimed === null}
        aria-label={aimed === null ? text.fire : fill(text.fireAt, { cell: cellName(aimed) })}
        data-testid={`fh-fire-${seat}`}
        onClick={() => {
          if (aimed === null) return;
          setAim(null);
          submit({ kind: "fire", cell: aimed });
        }}
      >
        {text.fire}
      </button>
    </div>
  );
}
