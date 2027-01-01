import type { CornerCue } from "@city-racer/core";

/** The keys for what the sign asks, or the names of the buttons on a phone. */
function keys({ action, turn }: CornerCue, touchUi: boolean): string {
  if (action === "brake") return touchUi ? "Hold Brake" : "Hold \u2193 or S";
  const way = turn === 1 ? (touchUi ? "\u25B6" : "\u2192") : touchUi ? "\u25C0" : "\u2190";
  if (action === "drift") return `Hold ${touchUi ? "Drift" : "Space"} + ${way}`;
  return `Hold ${way}`;
}

const SAYS = { ready: "Sharp", brake: "Brake", drift: "Drift", steer: "Turn" } as const;

/** Which way the sharp corner ahead goes, and what to press for it. */
export function CornerSign({ corner, touchUi }: { corner: CornerCue; touchUi: boolean }) {
  const { action, turn, metres } = corner;
  const way = turn === 1 ? "right" : "left";
  return (
    <div class={`hud-corner ${action}`} data-testid="corner">
      <svg viewBox="0 0 40 40" class={way} aria-hidden="true">
        <path d="M12 36V20Q12 13 19 13H25V5L38 17L25 29V21H20V36Z" />
      </svg>
      <div>
        <strong>{action === "brake" ? SAYS.brake : `${SAYS[action]} ${way}`}</strong>
        <span>
          {action === "ready" ? `${Math.round(metres / 10) * 10} m` : keys(corner, touchUi)}
        </span>
      </div>
    </div>
  );
}
