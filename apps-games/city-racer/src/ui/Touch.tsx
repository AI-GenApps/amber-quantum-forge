import type { TouchButton, TouchInput } from "@city-drive/app/src/input/touch";
import type { CornerCue } from "@city-racer/core";
import { useLayoutEffect, useState } from "preact/hooks";

interface Props {
  input: TouchInput;
  button: TouchButton;
  label: string;
  text: string;
}

/** Down while a finger is on it; each pointer is tracked so two thumbs work at once. */
function Hold({ input, button, label, text }: Props) {
  const [down, setDown] = useState(false);
  const release = (event: PointerEvent) => {
    input.release(button, event.pointerId);
    setDown(input.isHeld(button));
  };
  return (
    <button
      type="button"
      class={`touch touch-${button} ${down ? "down" : ""}`}
      aria-label={label}
      onPointerDown={(event) => {
        event.preventDefault();
        input.press(button, event.pointerId);
        setDown(true);
      }}
      onPointerUp={release}
      onPointerCancel={release}
      onPointerLeave={release}
      onContextMenu={(event) => event.preventDefault()}
    >
      <span aria-hidden="true">{text}</span>
    </button>
  );
}

interface TouchProps {
  input: TouchInput;
  autoGas: boolean;
  /** Lights up the buttons the corner ahead asks for. */
  corner?: CornerCue | undefined;
}

/** The class that lights the buttons for a corner. */
function asked({ action, turn }: CornerCue): string {
  if (action === "brake") return "ask-brake";
  if (action === "ready") return "";
  return `ask-${turn === 1 ? "right" : "left"} ${action === "drift" ? "ask-drift" : ""}`;
}

export function Touch({ input, autoGas, corner }: TouchProps) {
  // The buttons leave the page on pause, so a finger still down never reports that it lifted.
  useLayoutEffect(() => () => input.releaseAll(), [input]);
  return (
    <div class={`touch-layer ${corner ? asked(corner) : ""}`}>
      <div class="pad pad-left">
        <Hold input={input} button="left" label="Steer left" text={"\u25C0"} />
        <Hold input={input} button="right" label="Steer right" text={"\u25B6"} />
      </div>
      <div class="pad pad-right">
        <Hold input={input} button="brake" label="Brake" text="Brake" />
        {!autoGas && <Hold input={input} button="gas" label="Gas" text="Gas" />}
        <Hold input={input} button="handbrake" label="Drift" text="Drift" />
      </div>
      <Hold input={input} button="reset" label="Reset car" text={"\u21BA"} />
    </div>
  );
}
