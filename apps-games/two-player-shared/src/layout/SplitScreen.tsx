import type { Rect, Seat, SplitZones } from "@web-games/two-player-core";
import type { ComponentChildren, RefObject } from "preact";
import { useEffect, useRef } from "preact/hooks";
import { SeatZone } from "../input";

export interface SeatRegionProps {
  seat: Seat;
  /** The game's view of this seat, drawn upright; the top seat's copy is turned half a turn. */
  children?: ComponentChildren;
  /** Countdown, result and buttons, drawn above the game and outside the touch surface. */
  overlay?: ComponentChildren;
  /** A seat that takes no touches (the bot's). */
  disabled?: boolean;
}

/**
 * One half of the screen: a touch surface with the game's view, and an overlay layer on top.
 * Seat 2's region is rotated 180 degrees so it reads right way up for the player across the device.
 */
export function SeatRegion({ seat, children, overlay, disabled = false }: SeatRegionProps) {
  return (
    <div class={`duo-seat duo-seat--${seat}`} data-seat={seat} data-testid={`seat-${seat}`}>
      <SeatZone seat={seat} disabled={disabled}>
        <div class={`duo-face duo-face--${seat}`}>{children}</div>
      </SeatZone>
      <div class={`duo-seat__overlay duo-face duo-face--${seat}`}>{overlay}</div>
    </div>
  );
}

export interface SplitScreenProps {
  p2: ComponentChildren;
  strip: ComponentChildren;
  p1: ComponentChildren;
  /** A shared layer under both seats, not rotated (the game's Table). */
  table?: ComponentChildren;
  /** Full-screen layers above everything: the pass-the-device cover, pause, particles. */
  overlay?: ComponentChildren;
  /** Told the real region rectangles whenever the layout changes size. */
  onLayout?(zones: SplitZones): void;
  /** The play surface element, so the feel layer can shake it. */
  surfaceRef?: RefObject<HTMLDivElement | null>;
}

const toRect = (box: DOMRect, origin: DOMRect): Rect => ({
  x: box.left - origin.left,
  y: box.top - origin.top,
  width: box.width,
  height: box.height,
});

/**
 * The portrait play surface: seat 2 on top (rotated), a safe-area-aware centre strip, seat 1 below.
 * Both seats get equal height; the strip carries scores and the exit tab and sits between them.
 */
export function SplitScreen({
  p2,
  strip,
  p1,
  table,
  overlay,
  onLayout,
  surfaceRef,
}: SplitScreenProps) {
  const root = useRef<HTMLDivElement>(null);
  const report = useRef(onLayout);
  report.current = onLayout;

  useEffect(() => {
    const element = root.current;
    if (!element || typeof ResizeObserver === "undefined") return undefined;
    const measure = (): void => {
      const origin = element.getBoundingClientRect();
      const part = (selector: string): DOMRect | null =>
        element.querySelector(selector)?.getBoundingClientRect() ?? null;
      const top = part(".duo-seat[data-seat='p2']");
      const mid = part(".duo-strip");
      const bottom = part(".duo-seat[data-seat='p1']");
      if (!top || !mid || !bottom || origin.width === 0) return;
      report.current?.({
        p2: toRect(top, origin),
        strip: toRect(mid, origin),
        p1: toRect(bottom, origin),
      });
    };
    const observer = new ResizeObserver(measure);
    observer.observe(element);
    measure();
    return () => observer.disconnect();
  }, []);

  return (
    <div class="duo-split" data-testid="split-screen" ref={root}>
      <div class="duo-split__surface" {...(surfaceRef ? { ref: surfaceRef } : {})}>
        {table ? <div class="duo-table">{table}</div> : null}
        {p2}
        <div class="duo-strip" data-testid="center-strip">
          {strip}
        </div>
        {p1}
      </div>
      {overlay}
    </div>
  );
}
