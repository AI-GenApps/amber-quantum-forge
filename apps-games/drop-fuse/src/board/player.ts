import type { DropFuseEvent } from "@web-games/drop-fuse-core";
import { createSignal, type Signal } from "../state/signal";
import { buildTimeline, type Fx, restingTiles, type TileView, type Timeline } from "./timeline";

export interface FxItem {
  readonly key: number;
  readonly fx: Fx;
}

export interface BoardView {
  readonly tiles: readonly TileView[];
  readonly fx: readonly FxItem[];
  /** True while a move is still animating; the next tap skips to the end first. */
  readonly busy: boolean;
}

export interface PlayerOptions {
  readonly reducedMotion: () => boolean;
  /** Called once per frame that shows a new set of tiles (sound and haptic hooks). */
  readonly onFrame?: (frameIndex: number, timeline: Timeline) => void;
  readonly fxLifetimeMs?: number;
}

export interface BoardPlayer {
  readonly view: Signal<BoardView>;
  /** Shows a board without animation (new game, resume, undo). */
  reset(cols: readonly (readonly number[])[]): void;
  /** Animates the events of one move on top of the current board. */
  play(events: readonly DropFuseEvent[]): Timeline;
  /** Jumps to the end of the running animation. */
  skip(): void;
  pause(): void;
  resume(): void;
  dispose(): void;
}

const FX_LIFETIME_MS = 1100;

export const createBoardPlayer = (options: PlayerOptions): BoardPlayer => {
  const lifetime = options.fxLifetimeMs ?? FX_LIFETIME_MS;
  const view = createSignal<BoardView>({ tiles: [], fx: [], busy: false });
  let rest: readonly TileView[] = [];
  let nextId = 1;
  let fxId = 0;
  let timer: ReturnType<typeof setTimeout> | null = null;
  const fxTimers = new Set<ReturnType<typeof setTimeout>>();
  let running: { timeline: Timeline; index: number } | null = null;
  let paused = false;
  let pendingDelay: number | null = null;

  const stopTimer = (): void => {
    if (timer !== null) clearTimeout(timer);
    timer = null;
  };

  const show = (tiles: readonly TileView[], busy: boolean, extra: readonly FxItem[] = []): void => {
    const current = view.get();
    view.set({ tiles, busy, fx: extra.length > 0 ? [...current.fx, ...extra] : current.fx });
  };

  const addFx = (timeline: Timeline, index: number): FxItem[] =>
    (timeline.frames[index]?.fx ?? []).map((fx) => {
      fxId += 1;
      return { key: fxId, fx };
    });

  const expire = (items: readonly FxItem[]): void => {
    if (items.length === 0) return;
    const handle = setTimeout(() => {
      fxTimers.delete(handle);
      const keys = new Set(items.map((item) => item.key));
      const current = view.get();
      view.set({ ...current, fx: current.fx.filter((item) => !keys.has(item.key)) });
    }, lifetime);
    fxTimers.add(handle);
  };

  const clearEffects = (): void => {
    for (const handle of fxTimers) clearTimeout(handle);
    fxTimers.clear();
    const current = view.get();
    if (current.fx.length) view.set({ ...current, fx: [] });
  };

  const schedule = (delay: number): void => {
    pendingDelay = delay;
    if (paused) return;
    timer = setTimeout(() => {
      timer = null;
      if (paused) return;
      pendingDelay = null;
      step();
    }, delay);
  };

  const step = (): void => {
    if (running === null || paused) return;
    const { timeline } = running;
    const frame = timeline.frames[running.index] as Timeline["frames"][number];
    const items = addFx(timeline, running.index);
    const last = running.index === timeline.frames.length - 1;
    show(frame.tiles, !last, items);
    expire(items);
    options.onFrame?.(running.index, timeline);
    if (last) {
      running = null;
      return;
    }
    running.index += 1;
    schedule(frame.holdMs);
  };

  const finish = (): void => {
    if (paused) return;
    stopTimer();
    while (running !== null) {
      step();
      stopTimer();
    }
  };

  return {
    view,
    reset(cols) {
      stopTimer();
      pendingDelay = null;
      running = null;
      clearEffects();
      const built = restingTiles(cols, nextId);
      rest = built.tiles;
      nextId = built.nextId;
      show(rest, false);
    },
    play(events) {
      finish();
      clearEffects();
      const timeline = buildTimeline(rest, nextId, events);
      rest = timeline.rest;
      nextId = timeline.nextId;
      if (options.reducedMotion()) {
        // One still frame: the end state, with the effects as plain text.
        const items = timeline.frames.flatMap((_, index) => addFx(timeline, index));
        const quiet = items.filter((item) => item.fx.kind !== "burst");
        show(rest, false, quiet);
        expire(quiet);
        for (let index = 0; index < timeline.frames.length; index += 1) {
          options.onFrame?.(index, timeline);
        }
        return timeline;
      }
      running = { timeline, index: 0 };
      step();
      return timeline;
    },
    skip: finish,
    pause() {
      if (paused) return;
      paused = true;
      stopTimer();
      clearEffects();
    },
    resume() {
      if (!paused) return;
      paused = false;
      if (running !== null && pendingDelay !== null) schedule(pendingDelay);
    },
    dispose() {
      stopTimer();
      pendingDelay = null;
      running = null;
      for (const handle of fxTimers) clearTimeout(handle);
      fxTimers.clear();
    },
  };
};
