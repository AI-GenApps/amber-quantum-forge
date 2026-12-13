// biome-ignore-all lint/a11y/noNoninteractiveTabindex: the table is a keyboard application surface (role=application)
import type { GameState, Move } from "@web-games/solitaire-core";
import { useEffect, useMemo, useRef, useState } from "preact/hooks";
import { cardLabel, pileLabel } from "../a11y/labels";
import { CardView } from "../cards/CardView";
import { type Cursor, cursorSource, defaultCursor, moveCursor } from "./cursor";
import {
  dropMove,
  dropTargets,
  grabCount,
  heldCards,
  moveSource,
  moveSourceIndex,
  movesFrom,
  moveTarget,
  parsePile,
  resolveDrop,
  type Source,
} from "./input";
import {
  computeGeometry,
  computeLayout,
  type Metrics,
  pileTopRect,
  type Rect,
  type TableGeometry,
} from "./layout";
import { Slots } from "./Slots";
import { StockBadge } from "./StockBadge";
import { type Size, useElementSize } from "./useTableSize";

interface TableSettings {
  readonly leftHanded: boolean;
  readonly largeIndex: boolean;
  readonly cardBack: string;
}

export interface TableProps {
  readonly state: GameState;
  readonly settings: TableSettings;
  /** Overrides the measured size (tests). */
  readonly size?: Size;
  readonly hint: Move | null;
  /** False for the nudge hint level: highlight the card but not where it goes. */
  readonly hintTarget?: boolean;
  /** Pulses the stock while the game suggests dealing or drawing from it. */
  readonly nudgeStock?: boolean;
  /** When true the table ignores input (celebration, auto-complete). */
  readonly locked: boolean;
  readonly onMove: (move: Move) => void;
  readonly onTap: (source: Source) => void;
  readonly onReject: () => void;
  readonly onPick: () => void;
  readonly onCursor: (text: string) => void;
}

interface DragState {
  readonly source: Source;
  readonly cards: readonly number[];
  readonly targets: ReadonlySet<string>;
  readonly dx: number;
  readonly dy: number;
}

interface Pending {
  readonly source: Source | null;
  readonly startX: number;
  readonly startY: number;
  readonly grabX: number;
  readonly grabY: number;
  readonly pointerId: number;
}

const DRAG_THRESHOLD = 6;
const FALLBACK: Size = { width: 390, height: 640 };

const sourceFromElement = (el: Element | null): Source | null => {
  const card = el?.closest<HTMLElement>("[data-card]");
  if (card) {
    return { pile: card.dataset.pile ?? "", index: Number(card.dataset.index ?? 0) };
  }
  const slot = el?.closest<HTMLElement>("[data-slot]");
  if (slot) return { pile: slot.dataset.slot ?? "", index: 0 };
  return null;
};

const cardName = (state: GameState, card: number, pile: string, faceUp: boolean): string => {
  const place = pileLabel(state, pile).split(":")[0] ?? pile;
  return faceUp ? `${cardLabel(card)}, ${place}` : `Face-down card, ${place}`;
};

export function Table(props: TableProps) {
  const { state, settings, hint, locked } = props;
  const { ref, size: measured } = useElementSize(props.size ?? FALLBACK);
  const size = props.size ?? measured;
  const metrics: Metrics = useMemo(
    () =>
      computeLayout({
        variant: state.options.variant,
        width: size.width,
        height: size.height,
        leftHanded: settings.leftHanded,
        largeIndex: settings.largeIndex,
      }),
    [state.options.variant, size.width, size.height, settings.leftHanded, settings.largeIndex],
  );
  const geometry: TableGeometry = useMemo(() => computeGeometry(state, metrics), [state, metrics]);

  const [drag, setDrag] = useState<DragState | null>(null);
  const [cursor, setCursor] = useState<Cursor | null>(null);
  const [held, setHeld] = useState<{ source: Source; targets: ReadonlySet<string> } | null>(null);
  const pending = useRef<Pending | null>(null);
  const previous = useRef(new Map<number, boolean>());

  const turned = new Set<number>();
  for (const p of geometry.placements) {
    if (p.faceUp && previous.current.get(p.card) === false) turned.add(p.card);
  }
  useEffect(() => {
    const next = new Map<number, boolean>();
    for (const p of geometry.placements) next.set(p.card, p.faceUp);
    previous.current = next;
  }, [geometry]);

  const local = (event: PointerEvent): { x: number; y: number } => {
    const el = ref.current as HTMLElement;
    const box = el.getBoundingClientRect();
    return {
      x: event.clientX - box.left + el.scrollLeft,
      y: event.clientY - box.top + el.scrollTop,
    };
  };

  const placementOf = (source: Source) =>
    geometry.placements.find((p) => p.pile === source.pile && p.index === source.index);

  const onPointerDown = (event: PointerEvent) => {
    if (locked || event.button > 0) return;
    const source = sourceFromElement(event.target as Element);
    const at = local(event);
    const place = source ? placementOf(source) : undefined;
    pending.current = {
      source,
      startX: at.x,
      startY: at.y,
      grabX: place ? at.x - place.x : 0,
      grabY: place ? at.y - place.y : 0,
      pointerId: event.pointerId,
    };
    (ref.current as HTMLElement).setPointerCapture?.(event.pointerId);
  };

  const onPointerMove = (event: PointerEvent) => {
    const start = pending.current;
    if (!start?.source || locked) return;
    const at = local(event);
    const dx = at.x - start.startX;
    const dy = at.y - start.startY;
    if (!drag) {
      if (Math.hypot(dx, dy) < DRAG_THRESHOLD) return;
      const cards = heldCards(state, start.source);
      if (cards.length === 0) return;
      const targets = dropTargets(state, movesFrom(state, start.source));
      props.onPick();
      setDrag({ source: start.source, cards, targets, dx, dy });
      return;
    }
    setDrag({ ...drag, dx, dy });
  };

  const finishDrag = (current: DragState, event: PointerEvent) => {
    const at = local(event);
    const head = placementOf(current.source);
    const heldRect: Rect = {
      x: (head?.x ?? 0) + current.dx,
      y: (head?.y ?? 0) + current.dy,
      w: metrics.cw,
      h: metrics.ch,
    };
    const target = resolveDrop(geometry.zones, at, heldRect, current.targets);
    const move = target ? dropMove(state, current.source, target) : null;
    setDrag(null);
    if (move) props.onMove(move);
    else props.onReject();
  };

  const onPointerUp = (event: PointerEvent) => {
    const start = pending.current;
    pending.current = null;
    (ref.current as HTMLElement).releasePointerCapture?.(event.pointerId);
    if (drag) {
      finishDrag(drag, event);
      return;
    }
    if (start?.source && !locked) {
      setCursor(null);
      props.onTap(start.source);
    }
  };

  const onPointerCancel = () => {
    pending.current = null;
    setDrag(null);
  };

  const onKeyDown = (event: KeyboardEvent) => {
    if (locked) return;
    const dirs: Record<string, "left" | "right" | "up" | "down"> = {
      ArrowLeft: "left",
      ArrowRight: "right",
      ArrowUp: "up",
      ArrowDown: "down",
    };
    const dir = dirs[event.key];
    if (dir) {
      event.preventDefault();
      const next = moveCursor(state, metrics, cursor ?? defaultCursor(state), dir);
      setCursor(next);
      props.onCursor(pileLabel(state, next.pile));
      return;
    }
    if (event.key === "Escape" && held) {
      event.preventDefault();
      event.stopPropagation();
      setHeld(null);
      return;
    }
    const at = cursor ?? defaultCursor(state);
    if (event.key === "Enter") {
      event.preventDefault();
      setCursor(at);
      if (!held) {
        if (grabCount(state, cursorSource(at)) === null) {
          if (at.pile === "stock") props.onTap(cursorSource(at));
          else props.onReject();
          return;
        }
        const targets = dropTargets(state, movesFrom(state, cursorSource(at)));
        if (targets.size === 0) {
          props.onReject();
          return;
        }
        props.onPick();
        setHeld({ source: cursorSource(at), targets });
        return;
      }
      const move = dropMove(state, held.source, at.pile);
      setHeld(null);
      if (move) props.onMove(move);
      else props.onReject();
      return;
    }
    if (event.key === " " || event.key === "Spacebar") {
      event.preventDefault();
      setCursor(at);
      setHeld(null);
      props.onTap(cursorSource(at));
    }
  };

  // The cursor must stay on a real card after the state changes underneath it.
  useEffect(() => {
    setHeld(null);
    setCursor((current) => {
      if (!current) return current;
      const { kind, n } = parsePile(current.pile);
      if (kind !== "t") return current;
      const length = (state.tableau[n] as readonly number[] | undefined)?.length ?? 0;
      return { pile: current.pile, index: Math.max(0, Math.min(current.index, length - 1)) };
    });
  }, [state]);

  const dragged = new Set(drag?.cards ?? []);
  const hintSource = hint ? { pile: moveSource(hint), index: moveSourceIndex(state, hint) } : null;
  const hintCards = new Set(hintSource ? heldCards(state, hintSource) : []);
  const hintTarget = hint && props.hintTarget !== false ? moveTarget(state, hint) : null;
  const hintRect = hintTarget ? pileTopRect(geometry, metrics, hintTarget) : null;
  const dropOptions = drag?.targets ?? held?.targets ?? new Set<string>();
  const cursorRect = cursor ? placementRect(geometry, metrics, cursor) : null;
  const heldCardSet = new Set(held ? heldCards(state, held.source) : []);

  const cardsToDraw = geometry.placements.map((p) => {
    const isDrag = dragged.has(p.card);
    const order = isDrag ? (drag?.cards.indexOf(p.card) ?? 0) : 0;
    const x = isDrag ? p.x + (drag?.dx ?? 0) : p.x;
    const y = isDrag ? p.y + (drag?.dy ?? 0) : p.y;
    const classes = [
      "card",
      p.faceUp ? "card--up" : "card--down",
      isDrag ? "card--drag" : "",
      turned.has(p.card) ? "card--turn" : "",
      hintCards.has(p.card) ? "card--hint" : "",
      heldCardSet.has(p.card) ? "card--held" : "",
    ]
      .filter(Boolean)
      .join(" ");
    return (
      <div
        key={p.card}
        class={classes}
        data-card={p.card}
        data-pile={p.pile}
        data-index={p.index}
        data-face={p.faceUp ? "up" : "down"}
        role="img"
        aria-label={cardName(state, p.card, p.pile, p.faceUp)}
        style={{
          width: `${metrics.cw}px`,
          height: `${metrics.ch}px`,
          transform: `translate(${x}px, ${y}px)`,
          zIndex: isDrag ? 1000 + order : p.z,
        }}
      >
        <CardView
          card={p.card}
          faceUp={p.faceUp}
          back={settings.cardBack}
          largeIndex={settings.largeIndex}
        />
      </div>
    );
  });

  return (
    <div
      ref={ref}
      class="table"
      data-testid="table"
      data-variant={state.options.variant}
      data-cw={metrics.cw}
      role="application"
      aria-label="Solitaire table. Arrow keys move, Enter picks up and places, Space moves a card for you."
      tabIndex={0}
      onPointerDown={onPointerDown}
      onPointerMove={onPointerMove}
      onPointerUp={onPointerUp}
      onPointerCancel={onPointerCancel}
      onKeyDown={onKeyDown}
    >
      <div
        class="table-plane"
        style={{
          width: `${size.width}px`,
          height: `${Math.max(size.height, geometry.contentHeight + 12)}px`,
        }}
      >
        <Slots
          state={state}
          metrics={metrics}
          targets={dropOptions}
          cursor={cursor?.pile ?? null}
        />
        {state.options.variant === "spider"
          ? state.foundation.map((suit, run) => {
              const slot = metrics.slots[`f${run}`] as Rect;
              return (
                <div
                  key={`run-${run}`}
                  class="card card--up card--run"
                  data-run={run}
                  role="img"
                  aria-label={`Completed run of ${["clubs", "diamonds", "hearts", "spades"][suit] ?? ""}`}
                  style={{
                    width: `${metrics.cw}px`,
                    height: `${metrics.ch}px`,
                    transform: `translate(${slot.x}px, ${slot.y}px)`,
                  }}
                >
                  <CardView
                    card={suit * 13 + 12}
                    faceUp
                    back={settings.cardBack}
                    largeIndex={false}
                  />
                </div>
              );
            })
          : null}
        {cardsToDraw}
        <StockBadge state={state} rect={metrics.slots.stock} nudge={props.nudgeStock === true} />
        {hintRect ? (
          <div
            class="hint-ring"
            data-testid="hint-target"
            style={{
              width: `${hintRect.w}px`,
              height: `${hintRect.h}px`,
              transform: `translate(${hintRect.x}px, ${hintRect.y}px)`,
            }}
          />
        ) : null}
        {cursorRect ? (
          <div
            class="cursor-ring"
            data-testid="cursor"
            style={{
              width: `${cursorRect.w}px`,
              height: `${cursorRect.h}px`,
              transform: `translate(${cursorRect.x}px, ${cursorRect.y}px)`,
            }}
          />
        ) : null}
      </div>
    </div>
  );
}

const placementRect = (geometry: TableGeometry, metrics: Metrics, cursor: Cursor): Rect => {
  const { kind } = parsePile(cursor.pile);
  if (kind === "t") {
    const hit = geometry.placements.find((p) => p.pile === cursor.pile && p.index === cursor.index);
    if (hit) return { x: hit.x, y: hit.y, w: metrics.cw, h: metrics.ch };
  }
  return pileTopRect(geometry, metrics, cursor.pile);
};
