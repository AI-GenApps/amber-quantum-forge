import { createRng } from "@web-games/kit/rng";
import { newContest } from "@web-games/two-player-core/room";
import { render } from "preact";
import { act } from "preact/test-utils";
import { afterEach, expect, test, vi } from "vitest";
import { Board } from "./Board";

const root = document.createElement("div");
function view() {
  const c = newContest("ludo", [1, 5], createRng(1));
  if (c.game !== "ludo") throw Error("Wrong game");
  c.rows[0]!.pieces = [4, 4, 57, -1];
  c.last = { seat: 1, die: 3, piece: null, from: -1, captured: [], triple: false };
  c.pending = true;
  return c;
}
afterEach(() => {
  render(null, root);
  vi.useRealTimers();
});
test("stacked pieces have individual controls and observers cannot move", () => {
  const v = view();
  const send = vi.fn(() => true);
  render(<Board view={v} seq={8} send={send} />, root);
  const buttons = root.querySelectorAll<HTMLButtonElement>(".ludo-actions button");
  expect(buttons.length).toBe(2);
  expect(buttons[1]!.getAttribute("aria-label")).toBe("Move A2 from step 4 to 7");
  buttons[1]!.click();
  expect(send).toHaveBeenCalledWith({ type: "piece", piece: 1 });
  render(<Board view={v} seq={8} />, root);
  expect(root.querySelector("button")).toBeNull();
});
test("only consecutive public moves animate and reduced motion snaps", () => {
  vi.useFakeTimers();
  const v = view();
  const show = (seq: number, reduced = false) =>
    act(() => {
      render(<Board view={v} seq={seq} reduced={reduced} />, root);
    });
  const step = () => root.querySelector("svg")?.getAttribute("data-step");
  show(8);
  v.pending = false;
  v.last = { ...v.last!, piece: 1, from: 4 };
  v.rows[0]!.pieces[1] = 7;
  show(9);
  expect(step()).toBe("4");
  act(() => {
    vi.advanceTimersByTime(85);
  });
  expect(step()).toBe("5");
  act(() => {
    vi.advanceTimersByTime(170);
  });
  expect(step()).toBeNull();
  show(11);
  expect(step()).toBeNull();
  show(12, true);
  expect(step()).toBeNull();
  render(null, root);
  show(12);
  expect(step()).toBeNull();
});
test("the last public square and all six private lane steps are distinct", () => {
  const v = view();
  const positions = new Set<string>();
  for (let p = 50; p <= 56; p++) {
    v.rows[0]!.pieces = [p, 57, 57, 57];
    render(<Board view={v} seq={8} />, root);
    const transform = root.querySelector(".ludo-token")!.parentElement!.getAttribute("transform")!;
    positions.add(transform.split(" scale")[0]!);
  }
  expect(positions.size).toBe(7);
});
