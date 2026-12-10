import { useEffect, useRef } from "preact/hooks";

export interface Shortcuts {
  readonly u?: () => void;
  readonly h?: () => void;
  readonly f?: () => void;
  readonly escape?: () => void;
}

export const useShortcuts = (handlers: Shortcuts, enabled = true): void => {
  const latest = useRef(handlers);
  latest.current = handlers;
  useEffect(() => {
    if (!enabled) return undefined;
    const onKey = (event: KeyboardEvent): void => {
      if (event.altKey || event.ctrlKey || event.metaKey) return;
      if (document.querySelector(".wg-sheet") !== null) return;
      const target = event.target;
      if (target instanceof HTMLInputElement || target instanceof HTMLTextAreaElement) return;
      const key = event.key.length === 1 ? event.key.toLowerCase() : event.key;
      const run =
        key === "u"
          ? latest.current.u
          : key === "h"
            ? latest.current.h
            : key === "f"
              ? latest.current.f
              : key === "Escape"
                ? latest.current.escape
                : undefined;
      if (run === undefined) return;
      event.preventDefault();
      run();
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [enabled]);
};
