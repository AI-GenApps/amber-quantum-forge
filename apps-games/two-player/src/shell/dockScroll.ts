/** Hide-on-scroll for the dock: down hides it, up brings it back. */
export interface DockScroll {
  hidden: boolean;
  /** The furthest point reached against the next change of direction. */
  anchor: number;
}

/** Pixels of travel in one direction before the dock moves, so a resting finger does not flicker it. */
export const DOCK_THRESHOLD = 12;
/** Within this of the top the dock always shows. */
export const DOCK_TOP = 4;

export const dockScroll = (
  state: Readonly<DockScroll>,
  scrollTop: number,
  maxScroll: number,
): DockScroll => {
  // Clamping drops the iOS rubber band: the bounce past either end is not travel.
  const top = Math.min(Math.max(scrollTop, 0), Math.max(maxScroll, 0));
  if (top <= DOCK_TOP) return { hidden: false, anchor: top };
  const travelled = top - state.anchor;
  if (state.hidden) {
    return travelled < -DOCK_THRESHOLD
      ? { hidden: false, anchor: top }
      : { hidden: true, anchor: Math.max(state.anchor, top) };
  }
  return travelled > DOCK_THRESHOLD
    ? { hidden: true, anchor: top }
    : { hidden: false, anchor: Math.min(state.anchor, top) };
};
