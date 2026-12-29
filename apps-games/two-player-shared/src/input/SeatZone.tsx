import {
  createPointerTracker,
  type GestureSink,
  MAX_POINTERS_PER_SEAT,
  type Seat,
} from "@web-games/two-player-core";
import { type ComponentChildren, createContext } from "preact";
import { useContext, useEffect, useLayoutEffect, useMemo, useRef } from "preact/hooks";
import { seatPointFromClient } from "./seatPoint";

/** Elements that handle their own taps; a touch that starts on one is not a seat gesture. */
const NATIVE_CONTROLS = "button, a, input, select, textarea, [data-native]";

interface SinkRegistry {
  setSink(sink: GestureSink | null): void;
}

const SeatSinkContext = createContext<SinkRegistry | null>(null);

/**
 * Lets a game's seat view receive that seat's touches as gestures in the seat's own frame.
 * Pass `null` to receive nothing (a bot seat, or a seat locked out between turns).
 */
export function useSeatSink(sink: GestureSink | null): void {
  const registry = useContext(SeatSinkContext);
  useEffect(() => {
    if (!registry) return undefined;
    registry.setSink(sink);
    return () => registry.setSink(null);
  }, [registry, sink]);
}

export interface SeatZoneProps {
  seat: Seat;
  /** Most simultaneous fingers tracked in this seat. Default 2. */
  maxPointers?: number;
  /** A seat that takes no touches, such as the bot's. */
  disabled?: boolean;
  frozen?: boolean;
  children?: ComponentChildren;
}

/**
 * One seat's touch surface: tracks its pointers by pointerId (a third finger waits), captures them
 * so a drag that leaves the region keeps reporting, maps positions into the seat's own upright
 * frame (turned half a turn for the top seat) and passes them to the game's gesture sink.
 */
export function SeatZone({
  seat,
  maxPointers = MAX_POINTERS_PER_SEAT,
  disabled = false,
  frozen = false,
  children,
}: SeatZoneProps) {
  const element = useRef<HTMLDivElement>(null);
  const sink = useRef<GestureSink | null>(null);
  const tracker = useMemo(() => createPointerTracker(maxPointers), [maxPointers]);
  const registry = useMemo<SinkRegistry>(
    () => ({
      setSink(next) {
        sink.current = next;
      },
    }),
    [],
  );

  const locate = (event: PointerEvent) => {
    const box = element.current?.getBoundingClientRect();
    if (!box) return null;
    return seatPointFromClient(seat, event.clientX, event.clientY, box);
  };
  const publish = (): void => {
    const target = element.current;
    if (target) target.dataset.pointers = String(tracker.count());
  };

  useLayoutEffect(() => {
    if (!frozen) return;
    for (const { id } of tracker.list()) sink.current?.cancel(id);
    tracker.clear();
    if (element.current) element.current.dataset.pointers = "0";
  }, [frozen, tracker]);

  const onDown = (event: PointerEvent): void => {
    if (disabled || frozen) return;
    // Real controls inside a seat (buttons) keep their own click; capturing the pointer would steal it.
    if (event.target instanceof Element && event.target.closest(NATIVE_CONTROLS)) return;
    const point = locate(event);
    if (!point) return;
    if (!tracker.down(event.pointerId, point, event.timeStamp)) return;
    try {
      element.current?.setPointerCapture(event.pointerId);
    } catch {
      // Capture is a nicety; a pointer that cannot be captured still reports while over the zone.
    }
    const target = element.current;
    if (target) target.dataset.downs = String(Number(target.dataset.downs ?? "0") + 1);
    publish();
    sink.current?.down(event.pointerId, point, event.timeStamp);
  };
  const onMove = (event: PointerEvent): void => {
    if (!tracker.has(event.pointerId)) return;
    const point = locate(event);
    if (!point) return;
    tracker.move(event.pointerId, point);
    sink.current?.move(event.pointerId, point, event.timeStamp);
  };
  const onUp = (event: PointerEvent): void => {
    if (!tracker.has(event.pointerId)) return;
    const point = locate(event) ?? tracker.get(event.pointerId)?.current;
    tracker.up(event.pointerId);
    publish();
    if (point) sink.current?.up(event.pointerId, point, event.timeStamp);
  };
  const onCancel = (event: PointerEvent): void => {
    if (!tracker.up(event.pointerId)) return;
    publish();
    sink.current?.cancel(event.pointerId);
  };

  return (
    <SeatSinkContext.Provider value={registry}>
      {/* biome-ignore lint/a11y/noStaticElementInteractions: a touch surface, not a control */}
      <div
        ref={element}
        class="duo-zone"
        data-seat={seat}
        data-testid={`zone-${seat}`}
        data-pointers="0"
        data-downs="0"
        data-disabled={disabled || frozen ? "true" : undefined}
        onPointerDown={onDown}
        onPointerMove={onMove}
        onPointerUp={onUp}
        onPointerCancel={onCancel}
        onContextMenu={(event) => event.preventDefault()}
      >
        {children}
      </div>
    </SeatSinkContext.Provider>
  );
}
