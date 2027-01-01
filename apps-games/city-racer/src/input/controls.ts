import {
  CombinedInput,
  GamepadInput,
  KeyboardInput,
  TouchInput,
} from "@city-drive/app/src/input/index";

export interface Controls {
  input: CombinedInput;
  touch: TouchInput;
}

/** Keyboard, on-screen buttons and gamepad, all live at once. */
export function createControls(target: EventTarget, nav: Pick<Navigator, "getGamepads">): Controls {
  const touch = new TouchInput();
  const input = new CombinedInput([
    new KeyboardInput(target),
    touch,
    new GamepadInput(() => nav.getGamepads?.() ?? []),
  ]);
  return { input, touch };
}
