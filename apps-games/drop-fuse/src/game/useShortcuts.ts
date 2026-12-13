import { useEffect } from "preact/hooks";
import { type KeyAction, keyAction } from "../board/input";

const INTERACTIVE = new Set(["INPUT", "TEXTAREA", "SELECT"]);

/** Window-level keyboard shortcuts for the game screen; ignored while typing or with a modifier. */
export const useShortcuts = (enabled: boolean, handle: (action: KeyAction) => void): void => {
  useEffect(() => {
    if (!enabled) return undefined;
    const listener = (event: KeyboardEvent): void => {
      const target = event.target as HTMLElement | null;
      if (target && INTERACTIVE.has(target.tagName)) return;
      const action = keyAction(event.key, event.ctrlKey || event.metaKey || event.altKey);
      if (action === null) return;
      // Arrow keys on a column button are handled by the board itself.
      if (action.kind === "focus" && target?.classList.contains("df-column")) return;
      event.preventDefault();
      handle(action);
    };
    window.addEventListener("keydown", listener);
    return () => window.removeEventListener("keydown", listener);
  }, [enabled, handle]);
};
