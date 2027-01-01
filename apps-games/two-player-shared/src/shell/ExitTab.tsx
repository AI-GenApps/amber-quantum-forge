import { useEffect, useRef, useState } from "preact/hooks";
import { matchText } from "./messages/match";

const EXIT_HOLD_MS = 700;

export interface ExitTabProps {
  /** Fired once the tab has been held for `holdMs`. */
  onExit(): void;
  /** Fired when the tab is released early, so the game can show a hint. */
  onEarlyRelease?(): void;
  /** Shown instead of the label for a moment, such as "Hold to exit". */
  hint?: boolean;
  holdMs?: number;
}

/**
 * The exit tab in the centre strip. Leaving a match needs a deliberate long press, so two players
 * mashing their halves never drop out by accident. A ring fills while the press is held.
 */
export function ExitTab({
  onExit,
  onEarlyRelease,
  hint = false,
  holdMs = EXIT_HOLD_MS,
}: ExitTabProps) {
  const [holding, setHolding] = useState(false);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const exit = useRef(onExit);
  exit.current = onExit;

  const stop = (): boolean => {
    if (timer.current === null) return false;
    clearTimeout(timer.current);
    timer.current = null;
    setHolding(false);
    return true;
  };
  const start = (): void => {
    if (timer.current !== null) return;
    setHolding(true);
    timer.current = setTimeout(() => {
      timer.current = null;
      setHolding(false);
      exit.current();
    }, holdMs);
  };
  const release = (): void => {
    if (stop()) onEarlyRelease?.();
  };
  useEffect(
    () => () => {
      if (timer.current !== null) clearTimeout(timer.current);
    },
    [],
  );

  return (
    <button
      type="button"
      class={`duo-exit${holding ? " duo-exit--holding" : ""}`}
      data-testid="exit-tab"
      data-holding={holding ? "true" : "false"}
      aria-label={matchText.exitLabel}
      style={{ "--duo-hold-ms": `${holdMs}ms` }}
      onPointerDown={(event) => {
        event.preventDefault();
        start();
      }}
      onPointerUp={release}
      onPointerCancel={release}
      onPointerLeave={release}
      onContextMenu={(event) => event.preventDefault()}
      onKeyDown={(event) => {
        if ((event.key === "Enter" || event.key === " ") && !event.repeat) start();
      }}
      onKeyUp={(event) => {
        if (event.key === "Enter" || event.key === " ") release();
      }}
    >
      <span class="duo-exit__ring" aria-hidden="true" />
      <span class="duo-exit__label">{hint ? matchText.exitHint : matchText.exit}</span>
    </button>
  );
}
