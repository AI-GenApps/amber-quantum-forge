import { type Color, type Move, parseSquare, type Square } from "@web-games/chess-core";
import { useCallback, useEffect, useRef, useState } from "preact/hooks";
import {
  activateSquare,
  cancelInput,
  escapeInput,
  type InputContext,
  type InputEffect,
  type InputResult,
  type InputState,
  initialInput,
  pressSquare,
  releaseSquare,
  startDrag,
  withFocus,
} from "./input";
import { BOARD_UNITS, type KeyMove, moveFocus, squareFromUnits } from "./layout";

export interface BoardInputOptions {
  readonly board: Uint8Array;
  readonly legal: readonly Move[];
  readonly selectableColor: Color | null;
  readonly autoQueen: boolean;
  readonly flipped: boolean;
  readonly resetKey: string | number;
  readonly onMove: (move: Move) => void;
  readonly onPromote: (from: Square, to: Square, moves: readonly Move[]) => void;
  readonly onIllegal?: (from: Square, to: Square) => void;
  readonly onSelect?: (square: Square) => void;
}

export interface DragPoint {
  readonly x: number;
  readonly y: number;
}

const DRAG_THRESHOLD_PX = 6;

const capturePointer = (element: SVGSVGElement | null, id: number): void => {
  try {
    element?.setPointerCapture?.(id);
  } catch {
    return;
  }
};
const ARROWS = new Set(["ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight"]);

export const useBoardInput = (options: BoardInputOptions) => {
  const svg = useRef<SVGSVGElement>(null);
  const [input, setInput] = useState<InputState>(() => initialInput());
  const stateRef = useRef(input);
  const [drag, setDrag] = useState<DragPoint | null>(null);
  const [keyboard, setKeyboard] = useState(false);
  const [focusToken, setFocusToken] = useState(0);
  const start = useRef<{ x: number; y: number } | null>(null);
  const latest = useRef(options);
  latest.current = options;

  const commit = useCallback((state: InputState) => {
    stateRef.current = state;
    setInput(state);
  }, []);

  // biome-ignore lint/correctness/useExhaustiveDependencies: a new position clears any selection
  useEffect(() => {
    commit({ ...stateRef.current, selected: null, drag: null });
    setDrag(null);
  }, [options.resetKey, commit]);

  const context = (): InputContext => ({
    board: latest.current.board,
    legal: latest.current.legal,
    selectableColor: latest.current.selectableColor,
    autoQueen: latest.current.autoQueen,
  });

  const fire = (effect: InputEffect): void => {
    const o = latest.current;
    if (effect.kind === "move") o.onMove(effect.move);
    else if (effect.kind === "promote") o.onPromote(effect.from, effect.to, effect.moves);
    else if (effect.kind === "illegal") o.onIllegal?.(effect.from, effect.to);
    else if (effect.kind === "select") o.onSelect?.(effect.square);
  };

  const apply = (result: InputResult): void => {
    commit(result.state);
    fire(result.effect);
  };

  const toUnits = (event: PointerEvent): DragPoint | null => {
    const element = svg.current;
    if (element === null) return null;
    const rect = element.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return null;
    return {
      x: ((event.clientX - rect.left) / rect.width) * BOARD_UNITS,
      y: ((event.clientY - rect.top) / rect.height) * BOARD_UNITS,
    };
  };

  const squareAt = (event: PointerEvent): Square | null => {
    const point = toUnits(event);
    if (point !== null) return squareFromUnits(point.x, point.y, latest.current.flipped);
    const target = event.target;
    if (!(target instanceof Element)) return null;
    const name = target.closest("[data-square]")?.getAttribute("data-square");
    return name ? parseSquare(name) : null;
  };

  const onPointerDown = (event: PointerEvent): void => {
    if (event.pointerType === "mouse" && event.button !== 0) return;
    const square = squareAt(event);
    if (square === null) return;
    setKeyboard(false);
    start.current = { x: event.clientX, y: event.clientY };
    capturePointer(svg.current, event.pointerId);
    apply(pressSquare(stateRef.current, square, context()));
  };

  const onPointerMove = (event: PointerEvent): void => {
    const current = stateRef.current;
    if (current.drag === null || start.current === null) return;
    if (!current.drag.active) {
      const moved = Math.hypot(event.clientX - start.current.x, event.clientY - start.current.y);
      if (moved < DRAG_THRESHOLD_PX) return;
      commit(startDrag(current));
    }
    const point = toUnits(event);
    if (point !== null) setDrag(point);
  };

  const onPointerUp = (event: PointerEvent): void => {
    if (stateRef.current.drag === null && start.current === null) return;
    start.current = null;
    setDrag(null);
    apply(releaseSquare(stateRef.current, squareAt(event), context()));
  };

  const onPointerCancel = (): void => {
    start.current = null;
    setDrag(null);
    commit(cancelInput(stateRef.current));
  };

  const onKeyDown = (event: KeyboardEvent): void => {
    if (event.altKey || event.ctrlKey || event.metaKey) return;
    setKeyboard(true);
    const current = stateRef.current;
    if (ARROWS.has(event.key)) {
      event.preventDefault();
      commit(
        withFocus(current, moveFocus(current.focus, event.key as KeyMove, latest.current.flipped)),
      );
      setFocusToken((token) => token + 1);
    } else if (event.key === "Enter" || event.key === " ") {
      event.preventDefault();
      apply(activateSquare(current, current.focus, context()));
    } else if (event.key === "Escape") {
      const result = escapeInput(current);
      if (result.handled) {
        event.preventDefault();
        event.stopPropagation();
        commit(result.state);
      }
    }
  };

  const onFocusSquare = (square: Square): void => {
    commit(withFocus(stateRef.current, square));
  };

  useEffect(() => {
    if (focusToken === 0) return;
    const name =
      String.fromCharCode(97 + (stateRef.current.focus & 7)) + ((stateRef.current.focus >> 3) + 1);
    const cell = svg.current?.querySelector<SVGElement>(`[data-square="${name}"]`);
    if (cell && typeof cell.focus === "function") cell.focus();
  }, [focusToken]);

  return {
    svg,
    input,
    drag,
    keyboard,
    handlers: { onPointerDown, onPointerMove, onPointerUp, onPointerCancel, onKeyDown },
    onFocusSquare,
  };
};
