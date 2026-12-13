import { type Direction, directionForKey } from "@web-games/hex-hive-core";
import { useEffect, useRef } from "preact/hooks";

export interface KeyHandlers {
  readonly onMove: (direction: Direction) => void;
  readonly onUndo: () => void;
}

/** The pure part: what a key press asks for. Q W E A S D slide, Z or U undoes, nothing else. */
export const keyAction = (
  event: Pick<KeyboardEvent, "key" | "ctrlKey" | "metaKey" | "altKey">,
): { kind: "move"; direction: Direction } | { kind: "undo" } | null => {
  if (event.ctrlKey || event.metaKey || event.altKey) return null;
  const direction = directionForKey(event.key);
  if (direction !== null) return { kind: "move", direction };
  const key = event.key.toLowerCase();
  return key === "z" || key === "u" ? { kind: "undo" } : null;
};

/** Desktop keyboard play; off while a sheet is open. */
export const useGameKeys = (handlers: KeyHandlers, enabled: boolean): void => {
  const latest = useRef(handlers);
  latest.current = handlers;
  useEffect(() => {
    if (!enabled) return undefined;
    const listener = (event: KeyboardEvent): void => {
      const action = keyAction(event);
      if (!action) return;
      event.preventDefault();
      if (action.kind === "move") latest.current.onMove(action.direction);
      else latest.current.onUndo();
    };
    window.addEventListener("keydown", listener);
    return () => window.removeEventListener("keydown", listener);
  }, [enabled]);
};
