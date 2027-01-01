import type { PadLike } from "@city-drive/app/src/input/gamepad";

export interface MenuActions {
  togglePause(): void;
  /** Move the focus through the buttons of the open menu. */
  move(by: 1 | -1): void;
  press(): void;
  back(): void;
  /** True while a menu is open, so the arrows and the pad belong to it. */
  inMenu(): boolean;
}

const A = 0;
const B = 1;
const START = 9;
const UP = 12;
const DOWN = 13;
const LEFT = 14;
const RIGHT = 15;

/** Click the focused control of the open menu, or its main button when focus is elsewhere. */
export function pressInPanel(root: ParentNode, active: Element | null): void {
  const panel = root.querySelector(".panel");
  const target = panel?.contains(active)
    ? active
    : (panel?.querySelector("button.primary") ?? panel?.querySelector("button"));
  (target as HTMLElement | null | undefined)?.click();
}

const PRESS = new Set(["Space", "Enter", "NumpadEnter"]);

/** Esc, P, and in a menu the arrows, Space and Enter. */
export function bindMenuKeys(target: EventTarget, actions: MenuActions): () => void {
  const onKey = (event: Event) => {
    const { code, repeat } = event as KeyboardEvent;
    if (actions.inMenu() && PRESS.has(code)) {
      // The browser's own click would come on top of this one.
      event.preventDefault();
      if (!repeat) actions.press();
      return;
    }
    if ((code === "Escape" || code === "KeyP") && !repeat) actions.togglePause();
    else if (actions.inMenu() && (code === "ArrowDown" || code === "ArrowRight")) actions.move(1);
    else if (actions.inMenu() && (code === "ArrowUp" || code === "ArrowLeft")) actions.move(-1);
  };
  // Some browsers click a button when Space comes up, whatever happened when it went down.
  const onKeyUp = (event: Event) => {
    if ((event as KeyboardEvent).code === "Space") event.preventDefault();
  };
  target.addEventListener("keydown", onKey);
  target.addEventListener("keyup", onKeyUp);
  return () => {
    target.removeEventListener("keydown", onKey);
    target.removeEventListener("keyup", onKeyUp);
  };
}

/** Call once per frame: Start pauses; in a menu the d-pad moves, A presses and B goes back. */
export function createMenuPad(
  getPads: () => readonly (PadLike | null)[],
  actions: MenuActions,
): () => void {
  let held = new Set<number>();
  return () => {
    const pad = getPads().find((p): p is PadLike => p !== null);
    const down = new Set<number>();
    for (const button of [A, B, START, UP, DOWN, LEFT, RIGHT])
      if (pad?.buttons[button]?.pressed) down.add(button);
    const fresh = [...down].filter((b) => !held.has(b));
    held = down;
    for (const button of fresh) {
      if (button === START) actions.togglePause();
      else if (!actions.inMenu()) continue;
      else if (button === A) actions.press();
      else if (button === B) actions.back();
      else actions.move(button === DOWN || button === RIGHT ? 1 : -1);
    }
  };
}
