import type { Seat } from "@web-games/two-player-core";
import type { CarAction } from "@web-games/two-player-core/games/98-car-clash";
import { useEffect, useRef } from "preact/hooks";
import { text } from "./messages";

interface ControlProps {
  seat: Seat;
  /** Drive stays on after a tap (one finger per seat); otherwise it is on while the button is held. */
  toggle: boolean;
  driving: boolean;
  jump: "jump" | "flip" | "wait";
  disabled: boolean;
  playing: boolean;
  colour: string;
  submit(action: CarAction): boolean;
}

const KEY_PRESS = new Set([" ", "Enter"]); // english: key names

/** Starts a press on a button: take the pointer so the release still arrives if the finger slides off. */
const grab = (event: PointerEvent): void => {
  event.preventDefault();
  try {
    (event.currentTarget as HTMLElement | null)?.setPointerCapture(event.pointerId);
  } catch {
    // Capture is a nicety; a pointer that cannot be captured still reports while over the button.
  }
};

/**
 * The two big round buttons of a seat, upright in its own frame: Drive (hold, or tap to toggle on a
 * one-finger device) and Jump (tap; tap again in the air to flip). Real buttons, so the seat's touch
 * surface leaves them alone and the two can be held and tapped by two fingers at once.
 */
export function Controls({
  seat,
  toggle,
  driving,
  jump,
  disabled,
  playing,
  colour,
  submit,
}: ControlProps) {
  const held = useRef(false);
  const drive = (on: boolean): void => {
    submit({ type: "drive", seat, on });
  };
  const press = (): void => {
    if (disabled) return;
    if (toggle) {
      drive(!driving);
      return;
    }
    held.current = true;
    drive(true);
  };
  const release = (): void => {
    if (toggle || !held.current) return;
    held.current = false;
    drive(false);
  };
  // A thumb already on Drive when the countdown ends starts driving then.
  useEffect(() => {
    if (playing && held.current) submit({ type: "drive", seat, on: true });
  }, [playing, submit, seat]);

  return (
    <div class="cc__controls" data-testid={`cc-controls-${seat}`}>
      <button
        type="button"
        class={`cc__btn cc__btn--drive${driving ? " cc__btn--on" : ""}`}
        data-testid={`cc-drive-${seat}`}
        data-on={driving ? "true" : "false"}
        data-mode={toggle ? "toggle" : "hold"}
        aria-pressed={driving}
        disabled={disabled}
        style={{ borderColor: colour }}
        onPointerDown={(event: PointerEvent) => {
          grab(event);
          press();
        }}
        onPointerUp={release}
        onPointerCancel={release}
        onLostPointerCapture={release}
        onContextMenu={(event: Event) => event.preventDefault()}
        onKeyDown={(event: KeyboardEvent) => {
          if (event.repeat || !KEY_PRESS.has(event.key)) return;
          event.preventDefault();
          press();
        }}
        onKeyUp={release}
      >
        <svg viewBox="0 0 24 24" width="38" height="38" aria-hidden="true">
          <path class="cc-icon" d="M5 6l7 6l-7 6M12 6l7 6l-7 6" />
        </svg>
        <span class="cc__btn-label">{toggle && driving ? text.driveOn : text.drive}</span>
      </button>
      <button
        type="button"
        class={`cc__btn cc__btn--jump cc__btn--${jump}`}
        data-testid={`cc-jump-${seat}`}
        data-state={jump}
        disabled={disabled}
        style={{ borderColor: colour }}
        onPointerDown={(event: PointerEvent) => {
          event.preventDefault();
          if (!disabled) submit({ type: "jump", seat });
        }}
        onContextMenu={(event: Event) => event.preventDefault()}
        onKeyDown={(event: KeyboardEvent) => {
          if (event.repeat || !KEY_PRESS.has(event.key)) return;
          event.preventDefault();
          if (!disabled) submit({ type: "jump", seat });
        }}
      >
        <svg viewBox="0 0 24 24" width="38" height="38" aria-hidden="true">
          {jump === "flip" ? (
            <path class="cc-icon" d="M6 14a6 6 0 1 1 3 5M6 9v5h5" />
          ) : (
            <path class="cc-icon" d="M12 19V6M6 12l6-6l6 6" />
          )}
        </svg>
        <span class="cc__btn-label">{jump === "flip" ? text.flip : text.jump}</span>
      </button>
    </div>
  );
}
