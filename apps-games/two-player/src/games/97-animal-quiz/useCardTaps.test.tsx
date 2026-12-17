import { render } from "preact";
import { act } from "preact/test-utils";
import { afterEach, describe, expect, it } from "vitest";
import { SeatZone } from "../../input";
import { aqLayout, cardOrigin } from "./layout";
import { useCardTaps } from "./useCardTaps";

const layout = aqLayout({ width: 390, height: 380 });

function Probe({ taps }: { taps: number[] }) {
  // A fresh callback every render, as the seat view passes it.
  useCardTaps(true, layout, (position) => taps.push(position));
  return null;
}

const host = document.createElement("div");
afterEach(() => {
  render(null, host);
});

const fire = (zone: Element, type: string, point: [number, number]): void => {
  void act(() => {
    zone.dispatchEvent(
      new PointerEvent(type, {
        bubbles: true,
        cancelable: true,
        pointerId: 1,
        clientX: point[0],
        clientY: point[1],
      }),
    );
  });
};

describe("useCardTaps", () => {
  it("counts a tap even when the seat re-renders while the finger is down", () => {
    document.body.append(host);
    const taps: number[] = [];
    const mount = (): void => {
      void act(() => {
        render(
          <SeatZone seat="p1">
            <Probe taps={taps} />
          </SeatZone>,
          host,
        );
      });
    };
    mount();
    const zone = host.querySelector("[data-testid='zone-p1']");
    if (!zone) throw new Error("no zone");
    (zone as HTMLElement).getBoundingClientRect = () =>
      ({
        left: 0,
        top: 0,
        right: 390,
        bottom: 380,
        width: 390,
        height: 380,
        x: 0,
        y: 0,
      }) as DOMRect;
    const at = cardOrigin(layout, 5);
    const point: [number, number] = [at.x + layout.cardW / 2, at.y + layout.cardH / 2];
    fire(zone, "pointerdown", point);
    mount();
    mount();
    fire(zone, "pointerup", point);
    expect(taps).toEqual([5]);
  });
});
