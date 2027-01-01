import { text } from "./messages";
export interface BellProps {
  seat: string;
  ready: boolean;
  rung: boolean;
  shake: boolean;
  onRing(): void;
}

/** A round brass bell button, about 64 points across: grey until the pizza is full, then it glows. */
export function Bell({ seat, ready, rung, shake, onRing }: BellProps) {
  return (
    <button
      type="button"
      class={`tm-bell${ready ? " tm-bell--ready" : ""}${rung ? " tm-bell--rung" : ""}${shake ? " tm-bell--shake" : ""}`}
      data-testid={`tm-bell-${seat}`}
      data-state={rung ? "rung" : ready ? "ready" : "idle"}
      aria-label={rung ? text.rung : text.ring}
      disabled={!ready}
      onClick={onRing}
    >
      <svg viewBox="0 0 48 48" width="40" height="40" aria-hidden="true">
        <path
          d="M24 6a3 3 0 0 1 3 3v1.4A12 12 0 0 1 36 22v7l3.5 4.5H8.5L12 29v-7a12 12 0 0 1 9-11.6V9a3 3 0 0 1 3-3Z"
          class="tm-bell__body"
        />
        <path d="M14 23a10 10 0 0 1 6-8.6" class="tm-bell__shine" />
        <circle cx="24" cy="38.5" r="4" class="tm-bell__clapper" />
      </svg>
    </button>
  );
}
