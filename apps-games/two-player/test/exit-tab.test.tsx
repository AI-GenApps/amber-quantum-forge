import { render } from "preact";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { ExitTab } from "../../two-player-shared/src/shell/ExitTab";

const pointer = (el: Element, type: string): void => {
  el.dispatchEvent(new PointerEvent(type, { bubbles: true, cancelable: true, pointerId: 1 }));
};

describe("exit tab", () => {
  let host: HTMLElement;
  let exits = 0;
  let early = 0;
  const tab = (): Element => host.querySelector("[data-testid='exit-tab']") as Element;

  beforeEach(() => {
    vi.useFakeTimers();
    exits = 0;
    early = 0;
    host = document.createElement("div");
    document.body.append(host);
    render(
      <ExitTab holdMs={700} onExit={() => (exits += 1)} onEarlyRelease={() => (early += 1)} />,
      host,
    );
  });
  afterEach(() => {
    vi.useRealTimers();
    document.body.replaceChildren();
  });

  it("exits only after the full long press", async () => {
    pointer(tab(), "pointerdown");
    vi.advanceTimersByTime(699);
    expect(exits).toBe(0);
    vi.advanceTimersByTime(2);
    expect(exits).toBe(1);
    pointer(tab(), "pointerup");
    expect(early).toBe(0);
  });

  it("does not exit on a short tap, and reports the early release", () => {
    pointer(tab(), "pointerdown");
    vi.advanceTimersByTime(300);
    pointer(tab(), "pointerup");
    vi.advanceTimersByTime(2000);
    expect(exits).toBe(0);
    expect(early).toBe(1);
  });

  it("cancels when the finger slides off or the touch is cancelled", () => {
    pointer(tab(), "pointerdown");
    pointer(tab(), "pointerleave");
    vi.advanceTimersByTime(1000);
    pointer(tab(), "pointerdown");
    pointer(tab(), "pointercancel");
    vi.advanceTimersByTime(1000);
    expect(exits).toBe(0);
    expect(early).toBe(2);
  });

  it("can be held from the keyboard", () => {
    tab().dispatchEvent(new KeyboardEvent("keydown", { key: "Enter", bubbles: true }));
    vi.advanceTimersByTime(800);
    expect(exits).toBe(1);
  });

  it("marks the held state for the fill ring", async () => {
    expect(tab().getAttribute("data-holding")).toBe("false");
    pointer(tab(), "pointerdown");
    await vi.advanceTimersByTimeAsync(50);
    expect(tab().getAttribute("data-holding")).toBe("true");
    pointer(tab(), "pointerup");
    await vi.advanceTimersByTimeAsync(50);
    expect(tab().getAttribute("data-holding")).toBe("false");
  });

  it("shows the hint label when asked", async () => {
    render(<ExitTab hint onExit={() => undefined} />, host);
    await vi.advanceTimersByTimeAsync(50);
    expect(tab().textContent).toContain("Hold to exit");
  });
});
