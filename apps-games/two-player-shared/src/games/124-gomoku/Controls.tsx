import type { Seat } from "@web-games/two-player-core";
import { text } from "./messages";
import { Stone } from "./Stone";

const ARROWS = [
  ["left", -1, 0, "M15 5l-7 7 7 7"],
  ["up", 0, -1, "M5 15l7-7 7 7"],
  ["down", 0, 1, "M5 9l7 7 7-7"],
  ["right", 1, 0, "M9 5l7 7-7 7"],
] as const;

interface Props {
  seat: Seat;
  /** Left out in a room, where the bar above already names both players. */
  name?: string;
  status: string;
  /** This player is to move and may act now. */
  active: boolean;
  /** No buttons: the bot's side shows only its name and status. */
  watching?: boolean;
  /** A free point is picked. */
  ready: boolean;
  /** The side is turned half a turn, so its arrows are the board's opposites. */
  turned?: boolean;
  onMove(dx: number, dy: number): void;
  onPlace(): void;
}

export function Controls({ seat, active, turned = false, ...props }: Props) {
  const way = turned ? -1 : 1;
  return (
    <div class="gmk-controls" data-active={active ? "true" : "false"}>
      <p class="gmk-who">
        <svg viewBox="0 0 100 100" aria-hidden="true">
          <Stone seat={seat} />
        </svg>
        {props.name ? <strong>{props.name}</strong> : null}
        <span class="gmk-status" aria-live="polite" data-testid={`gomoku-status-${seat}`}>
          {props.status || text.yours}
        </span>
      </p>
      {props.watching ? null : (
        <div class="gmk-buttons">
          {ARROWS.map(([name, dx, dy, path]) => (
            <button
              key={name}
              type="button"
              class="duo-button gmk-arrow"
              data-testid={`gomoku-${name}-${seat}`}
              aria-label={text[name]}
              disabled={!active}
              onClick={() => props.onMove(dx * way, dy * way)}
            >
              <svg viewBox="0 0 24 24" aria-hidden="true">
                <path d={path} />
              </svg>
            </button>
          ))}
          <button
            type="button"
            class="duo-button duo-button--primary gmk-place"
            data-testid={`gomoku-place-${seat}`}
            disabled={!active || !props.ready}
            onClick={props.onPlace}
          >
            {text.place}
          </button>
        </div>
      )}
    </div>
  );
}
