import { createRng } from "@web-games/kit";
import type { GestureSink, Point, Seat } from "@web-games/two-player-core";
import {
  FLEET_LENGTHS,
  type FleetHuntAction,
  GRID,
  isValidFleet,
  randomFleet,
  type Ship,
} from "@web-games/two-player-core/games/96-fleet-hunt";
import { useEffect, useMemo, useRef, useState } from "preact/hooks";
import type { Feel } from "../../feel";
import { useSeatSink } from "../../input";
import { newMatchSeed } from "../../loop";
import {
  type Box,
  BUTTON,
  canRest,
  cellAtPoint,
  dockBox,
  dockSlotAt,
  type FleetLayout,
  LIFT,
  primaryButtonBox,
  randomButtonBox,
} from "./layout";
import { text } from "./messages";
import { Sea } from "./Sea";
import { ShipArt } from "./ShipArt";

const MOVED = 8;

interface Drag {
  readonly slot: number;
  /** Which cell of the ship the finger holds, counted from its first cell. */
  readonly grab: number;
  readonly horizontal: boolean;
  readonly start: Point;
  readonly point: Point;
  readonly origin: Ship | null;
  readonly moved: boolean;
}

type Slots = readonly (Ship | null)[];

const empty = (): Slots => FLEET_LENGTHS.map(() => null);
const style = (b: Box) => ({
  left: `${b.x}px`,
  top: `${b.y}px`,
  width: `${b.w}px`,
  height: `${b.h}px`,
});

/** The ship a dragged finger would drop, or null when the finger is not over the grid. */
const dropFor = (layout: FleetLayout, drag: Drag): Ship | null => {
  const cell = cellAtPoint(layout, { x: drag.point.x, y: drag.point.y - LIFT });
  if (cell === null) return null;
  const row = Math.floor(cell / GRID);
  const col = cell % GRID;
  return {
    length: FLEET_LENGTHS[drag.slot] ?? 0,
    horizontal: drag.horizontal,
    row: drag.horizontal ? row : row - drag.grab,
    col: drag.horizontal ? col - drag.grab : col,
  };
};

const others = (slots: Slots, slot: number): Ship[] =>
  slots.filter((s, i): s is Ship => s !== null && i !== slot);

export interface PlacementProps {
  seat: Seat;
  layout: FleetLayout;
  enabled: boolean;
  animate: boolean;
  feel: Feel;
  submit(action: FleetHuntAction): boolean;
  /** Reports what to tell the player: a hint, or why a drop was refused. */
  onSay(text: string | null): void;
}

/** Placement: drag ships from the dock onto the grid, tap one to turn it, then press Ready. */
export function Placement({ seat, layout, enabled, animate, feel, submit, onSay }: PlacementProps) {
  const [slots, setSlots] = useState<Slots>(empty);
  const [drag, setDrag] = useState<Drag | null>(null);
  const live = useRef({ slots, drag, layout });
  const rng = useRef(createRng(newMatchSeed()));
  const say = useRef(onSay);
  say.current = onSay;
  live.current.layout = layout;

  // The helpers read the live refs and the state setters, so one set serves every render.
  const ops = useMemo(() => {
    const setAll = (next: Slots): void => {
      live.current.slots = next;
      setSlots(next);
    };
    const setHeld = (next: Drag | null): void => {
      live.current.drag = next;
      setDrag(next);
    };
    const put = (slot: number, ship: Ship | null): void =>
      setAll(live.current.slots.map((s, i) => (i === slot ? ship : s)));
    const tell = (line: string): void => say.current(line);
    const turn = (slot: number): void => {
      const ship = live.current.slots[slot];
      if (!ship) return;
      const horizontal = !ship.horizontal;
      const turned: Ship = {
        ...ship,
        horizontal,
        row: Math.min(ship.row, GRID - (horizontal ? 1 : ship.length)),
        col: Math.min(ship.col, GRID - (horizontal ? ship.length : 1)),
      };
      if (canRest(turned, others(live.current.slots, slot))) {
        put(slot, turned);
        feel.emit("tap");
      } else tell(text.noRoom);
    };
    const chirp = (): void => feel.emit("tap");
    return { setAll, setHeld, put, tell, turn, chirp };
  }, [feel]);

  const sink = useMemo<GestureSink | null>(() => {
    if (!enabled) return null;
    let finger: number | null = null;
    return {
      down(id, point) {
        if (finger !== null) return;
        const l = live.current.layout;
        const { slots: held } = live.current;
        const slot = dockSlotAt(l, point);
        if (slot >= 0 && held[slot] === null) {
          const box = dockBox(l, slot);
          const grab = Math.min(
            FLEET_LENGTHS[slot] ?? 1,
            Math.max(0, Math.floor((point.y - box.y) / l.dockCell)),
          );
          finger = id;
          ops.setHeld({
            slot,
            grab: Math.min(grab, (FLEET_LENGTHS[slot] ?? 1) - 1),
            horizontal: false,
            start: point,
            point,
            origin: null,
            moved: false,
          });
          return;
        }
        const cell = cellAtPoint(l, point);
        if (cell === null) return;
        const index = held.findIndex((s) => s !== null && coversCell(s, cell));
        const ship = held[index];
        if (!ship) return;
        const grab = ship.horizontal
          ? (cell % GRID) - ship.col
          : Math.floor(cell / GRID) - ship.row;
        finger = id;
        ops.setHeld({
          slot: index,
          grab,
          horizontal: ship.horizontal,
          start: point,
          point,
          origin: ship,
          moved: false,
        });
      },
      move(id, point) {
        const d = live.current.drag;
        if (id !== finger || !d) return;
        const moved = d.moved || Math.hypot(point.x - d.start.x, point.y - d.start.y) > MOVED;
        ops.setHeld({ ...d, point, moved });
      },
      up(id, point) {
        const d = live.current.drag;
        if (id !== finger || !d) return;
        finger = null;
        ops.setHeld(null);
        const moved = d.moved || Math.hypot(point.x - d.start.x, point.y - d.start.y) > MOVED;
        if (!moved) {
          if (d.origin) ops.turn(d.slot);
          return;
        }
        const end = { ...d, point };
        const drop = dropFor(live.current.layout, end);
        if (drop === null) {
          ops.put(d.slot, null);
        } else if (canRest(drop, others(live.current.slots, d.slot))) {
          ops.put(d.slot, drop);
          ops.chirp();
        } else {
          ops.put(d.slot, d.origin);
          ops.tell(text.noFit);
        }
      },
      cancel(id) {
        if (id !== finger) return;
        finger = null;
        ops.setHeld(null);
      },
    };
  }, [enabled, ops]);
  useSeatSink(sink);

  useEffect(() => {
    if (!enabled) ops.setHeld(null);
  }, [enabled, ops]);

  const ghost = drag ? dropFor(layout, drag) : null;
  const ghostOk = drag && ghost ? canRest(ghost, others(slots, drag.slot)) : false;
  const sitting = slots.map((s, i) => (drag && drag.slot === i ? null : s));
  const ships = sitting.filter((s): s is Ship => s !== null);
  const all = slots.every((s) => s !== null);
  const ready = enabled && all && isValidFleet(slots);
  const rb = randomButtonBox(layout);
  const pb = primaryButtonBox(layout);

  const random = (): void => {
    ops.setAll(randomFleet(rng.current));
    feel.emit("tap");
  };
  const ok = (): void => {
    if (ready) submit({ kind: "fleet", ships: slots as Ship[] });
  };

  return (
    <div
      class="fh-place"
      data-testid={`fh-place-${seat}`}
      data-placed={ships.length}
      data-ready={ready ? "true" : "false"}
    >
      <div class="fh__abs" style={{ left: `${layout.gridLeft}px`, top: `${layout.gridTop}px` }}>
        <Sea
          kind="own"
          seat={seat}
          cell={layout.cell}
          fleet={ships}
          shots={[]}
          animate={animate}
          testId={`fh-sea-${seat}`}
        />
      </div>
      <svg
        class="fh__over"
        width={layout.width}
        height={layout.height}
        viewBox={`0 0 ${layout.width} ${layout.height}`}
        aria-hidden="true"
      >
        {FLEET_LENGTHS.map((length, slot) => {
          const box = dockBox(layout, slot);
          const away = slots[slot] !== null || drag?.slot === slot;
          return (
            <g
              key={slot}
              class={`fh-dock${away ? " fh-dock--away" : ""}`}
              data-testid={`fh-dock-${seat}-${slot}`}
            >
              <rect
                class="fh-dock__slot"
                x={box.x - 2}
                y={box.y - 2}
                width={box.w + 4}
                height={box.h + 4}
                rx={4}
              />
              <ShipArt
                ship={{ row: 0, col: 0, length, horizontal: false }}
                left={box.x}
                top={box.y}
                cell={layout.dockCell}
                owner={seat}
              />
            </g>
          );
        })}
        {drag && ghost ? (
          <ShipArt
            ship={ghost}
            left={layout.gridLeft}
            top={layout.gridTop}
            cell={layout.cell}
            owner={seat}
            state={ghostOk ? "ghost" : "bad"}
            testId={`fh-ghost-${seat}`}
          />
        ) : null}
      </svg>
      <button
        type="button"
        class="fh-btn"
        style={style(rb)}
        disabled={!enabled}
        data-testid={`fh-random-${seat}`}
        onClick={random}
      >
        {text.random}
      </button>
      <button
        type="button"
        class="fh-btn fh-btn--go"
        style={{ ...style(pb), height: `${BUTTON}px` }}
        disabled={!ready}
        data-testid={`fh-ready-${seat}`}
        onClick={ok}
      >
        {text.ready}
      </button>
    </div>
  );
}

const coversCell = (ship: Ship, cell: number): boolean => {
  const row = Math.floor(cell / GRID);
  const col = cell % GRID;
  return ship.horizontal
    ? row === ship.row && col >= ship.col && col < ship.col + ship.length
    : col === ship.col && row >= ship.row && row < ship.row + ship.length;
};
