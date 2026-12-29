import type { GestureSink } from "@web-games/two-player-core";
import { render } from "preact";
import { afterEach, describe, expect, it } from "vitest";
import { SeatZone, seatPointFromClient, useSeatSink } from "../../two-player-shared/src/input";
import { SeatRegion, SplitScreen } from "../../two-player-shared/src/layout";

const BOX = { left: 10, top: 100, width: 300, height: 400, right: 310, bottom: 500, x: 10, y: 100 };

const fire = (el: Element, type: string, id: number, x: number, y: number): void => {
  el.dispatchEvent(
    new PointerEvent(type, {
      bubbles: true,
      cancelable: true,
      pointerId: id,
      clientX: x,
      clientY: y,
    }),
  );
};

interface Log {
  events: string[];
}

function Listener({ log }: { log: Log }) {
  const sink: GestureSink = {
    down: (id, p) => void log.events.push(`down ${id} ${p.x},${p.y}`),
    move: (id, p) => void log.events.push(`move ${id} ${p.x},${p.y}`),
    up: (id, p) => void log.events.push(`up ${id} ${p.x},${p.y}`),
    cancel: (id) => void log.events.push(`cancel ${id}`),
  };
  useSeatSink(sink);
  return <span>game</span>;
}

const mount = async (node: preact.VNode): Promise<HTMLElement> => {
  const host = document.createElement("div");
  document.body.append(host);
  render(node, host);
  await new Promise((resolve) => setTimeout(resolve, 20)); // effects register the sinks
  return host;
};

const zoneOf = (host: HTMLElement, seat: string): HTMLElement => {
  const zone = host.querySelector<HTMLElement>(`[data-testid='zone-${seat}']`);
  if (!zone) throw new Error("zone missing");
  zone.getBoundingClientRect = () => BOX as DOMRect;
  return zone;
};

afterEach(() => document.body.replaceChildren());

describe("seat point mapping", () => {
  it("is relative to the region, turned half a turn for seat 2", () => {
    expect(seatPointFromClient("p1", 40, 150, BOX)).toEqual({ x: 30, y: 50 });
    expect(seatPointFromClient("p2", 40, 150, BOX)).toEqual({ x: 270, y: 350 });
  });
});

describe("seat zone", () => {
  it("reports downs, moves and ups in the seat's own frame", async () => {
    const log: Log = { events: [] };
    const host = await mount(
      <SeatZone seat="p2">
        <Listener log={log} />
      </SeatZone>,
    );
    const zone = zoneOf(host, "p2");
    fire(zone, "pointerdown", 4, 40, 150);
    fire(zone, "pointermove", 4, 60, 160);
    fire(zone, "pointerup", 4, 60, 160);
    expect(log.events).toEqual(["down 4 270,350", "move 4 250,340", "up 4 250,340"]);
    expect(zone.dataset.pointers).toBe("0");
    expect(zone.dataset.downs).toBe("1");
  });

  it("tracks two fingers by pointerId and ignores a third", async () => {
    const log: Log = { events: [] };
    const host = await mount(
      <SeatZone seat="p1">
        <Listener log={log} />
      </SeatZone>,
    );
    const zone = zoneOf(host, "p1");
    fire(zone, "pointerdown", 1, 20, 120);
    fire(zone, "pointerdown", 2, 200, 300);
    fire(zone, "pointerdown", 3, 100, 200);
    expect(zone.dataset.pointers).toBe("2");
    expect(zone.dataset.downs).toBe("2");
    fire(zone, "pointermove", 3, 110, 210);
    fire(zone, "pointermove", 2, 210, 310);
    expect(log.events).toEqual(["down 1 10,20", "down 2 190,200", "move 2 200,210"]);
    fire(zone, "pointercancel", 1, 0, 0);
    expect(log.events.at(-1)).toBe("cancel 1");
    expect(zone.dataset.pointers).toBe("1");
    fire(zone, "pointerdown", 3, 100, 200);
    expect(zone.dataset.pointers).toBe("2");
  });

  it("takes no touches when disabled (the bot's seat)", async () => {
    const log: Log = { events: [] };
    const host = await mount(
      <SeatZone seat="p2" disabled>
        <Listener log={log} />
      </SeatZone>,
    );
    const zone = zoneOf(host, "p2");
    fire(zone, "pointerdown", 1, 20, 120);
    expect(log.events).toEqual([]);
    expect(zone.dataset.downs).toBe("0");
  });

  it("leaves real buttons inside a seat alone so their click still works", async () => {
    const log: Log = { events: [] };
    const host = await mount(
      <SeatZone seat="p1">
        <Listener log={log} />
        <button type="button" data-testid="inner">
          take
        </button>
      </SeatZone>,
    );
    const zone = zoneOf(host, "p1");
    const button = host.querySelector("[data-testid='inner']") as Element;
    fire(button, "pointerdown", 1, 20, 120);
    expect(log.events).toEqual([]);
    expect(zone.dataset.pointers).toBe("0");
  });

  it("keeps the two seats' counters separate", async () => {
    const host = await mount(
      <SplitScreen p2={<SeatRegion seat="p2" />} p1={<SeatRegion seat="p1" />} strip={null} />,
    );
    fire(zoneOf(host, "p1"), "pointerdown", 1, 20, 120);
    fire(zoneOf(host, "p2"), "pointerdown", 2, 20, 120);
    fire(zoneOf(host, "p2"), "pointerdown", 3, 30, 130);
    expect(zoneOf(host, "p1").dataset.downs).toBe("1");
    expect(zoneOf(host, "p2").dataset.downs).toBe("2");
  });

  it("rotates the top seat's face and not the bottom seat's", async () => {
    const host = await mount(
      <SplitScreen p2={<SeatRegion seat="p2" />} p1={<SeatRegion seat="p1" />} strip={null} />,
    );
    expect(host.querySelector("[data-seat='p2'] .duo-face--p2")).not.toBeNull();
    expect(host.querySelector("[data-seat='p1'] .duo-face--p1")).not.toBeNull();
    expect(host.querySelector("[data-seat='p2'] .duo-face--p1")).toBeNull();
  });
});

it("cancels both held gestures on a room freeze before replacing the sink", async () => {
  const log: Log = { events: [] };
  const board = (frozen: boolean) => (
    <SeatZone seat="p1" frozen={frozen}>
      <Listener log={log} />
    </SeatZone>
  );
  const host = await mount(board(false));
  const zone = zoneOf(host, "p1");
  fire(zone, "pointerdown", 1, 20, 120);
  fire(zone, "pointerdown", 2, 200, 300);
  render(board(true), host);
  expect(zone.dataset.pointers).toBe("0");
  fire(zone, "pointerup", 1, 20, 120);
  fire(zone, "pointerdown", 3, 20, 120);
  render(board(false), host);
  fire(zone, "pointerdown", 4, 20, 120);
  expect(log.events).toEqual([
    "down 1 10,20",
    "down 2 190,200",
    "cancel 1",
    "cancel 2",
    "down 4 10,20",
  ]);
});
