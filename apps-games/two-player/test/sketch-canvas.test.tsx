import { render } from "preact";
import { act } from "preact/test-utils";
import { afterEach, expect, test, vi } from "vitest";
import { Canvas } from "../../two-player-shared/src/games/121-sketch-guess/Canvas";

afterEach(() => {
  render(null, document.body);
  vi.restoreAllMocks();
  vi.useRealTimers();
});
function mount() {
  vi.useFakeTimers();
  const messages: { base: number; ops: number[] }[] = [];
  const socket = Object.assign(new EventTarget(), {
    readyState: 1,
    send(raw: string) {
      if (raw !== "ink") messages.push(JSON.parse(raw).action);
    },
  });
  const command = { current: null as ((n: number) => void) | null };
  const context = {
    fillRect() {},
    beginPath() {},
    moveTo() {},
    lineTo() {},
    stroke() {},
    quadraticCurveTo() {},
  };
  vi.spyOn(HTMLCanvasElement.prototype, "getContext").mockReturnValue(
    context as unknown as CanvasRenderingContext2D,
  );
  const show = (online: boolean) =>
    act(() =>
      render(
        <Canvas
          socket={online ? (socket as unknown as WebSocket) : undefined}
          round={1}
          matchId="test"
          {...(online ? { tool: 0 } : {})}
          command={command}
        />,
        document.body,
      ),
    );
  show(true);
  const el = document.querySelector("canvas")!;
  el.setPointerCapture = vi.fn();
  let width = 1023;
  el.getBoundingClientRect = () => new DOMRect(0, 0, width, width);
  function receive(seq: number, ops: number[], snapshot = true) {
    socket.dispatchEvent(
      new MessageEvent("message", {
        data: JSON.stringify({ type: "ink", seq, ops, snapshot, round: 1, matchId: "test" }),
      }),
    );
  }
  receive(0, []);
  function point(type: string, x: number, id = 1) {
    const event = new PointerEvent(type, {
      isPrimary: id === 1,
      pointerId: id,
      clientX: x,
      clientY: 0,
    });
    Object.defineProperty(event, "timeStamp", { value: performance.now() });
    el.dispatchEvent(event);
  }
  return {
    show,
    point,
    receive,
    messages,
    command,
    resize: () => {
      width = 512;
    },
  };
}
test.each([
  0, 1,
])("a missing acknowledgement with server sequence %i preserves pending ink and edits", (seq) => {
  const { point, receive, messages, command } = mount();
  point("pointerdown", 12);
  vi.advanceTimersByTime(250);
  point("pointerup", 23);
  command.current!(-29);
  command.current!(-28);
  vi.advanceTimersByTime(2250);
  point("pointerdown", 44);
  receive(seq, seq ? [-1, 12] : []);
  point("pointerup", 55);
  vi.advanceTimersByTime(250);
  expect(messages).toEqual([
    { base: 0, ops: [-1, 12] },
    { base: seq, ops: [...(seq ? [] : [-1, 12]), 23, -29, -28, -1, 44, 55] },
  ]);
});
test("rotation, a second finger, cancellation and leaving the paper never extend a stroke", () => {
  const { point, messages, resize } = mount();
  point("pointerdown", 5);
  point("pointerdown", 33, 2);
  point("pointerup", 66, 2);
  resize();
  point("pointerup", 250);
  point("pointerdown", 10);
  point("pointercancel", 40);
  point("pointerup", 30);
  point("pointerdown", 20);
  point("pointermove", 520);
  point("pointerup", 60);
  vi.advanceTimersByTime(250);
  expect(messages[0]?.ops).toEqual([-1, 5, -1, 20, -1, 40]);
});
test("120 Hz input for a minute stays current with a 300 ms round trip", () => {
  const { point, messages, receive } = mount();
  point("pointerdown", 0);
  let acknowledged = 0;
  let sent = 0;
  const interval = setInterval(() => {
    if (sent === messages.length) return;
    const batch = messages[sent++]!;
    expect(batch.base).toBe(acknowledged);
    expect(batch.ops.length).toBeLessThanOrEqual(32);
    setTimeout(() => receive(++acknowledged, batch.ops, false), 300);
  }, 5);
  for (let i = 1; i <= 7200; i++) {
    vi.advanceTimersByTime(Math.round((i * 1000) / 120) - Math.round(((i - 1) * 1000) / 120));
    point("pointermove", i % 1024);
    if (i % 120 === 0) expect(messages.at(-1)?.ops.at(-1)).toBe((i - 33) % 1024);
  }
  vi.advanceTimersByTime(600);
  clearInterval(interval);
  expect(messages.length).toBe(121);
  expect(messages.flatMap((m) => m.ops)).toEqual([
    -1,
    ...Array.from({ length: 2401 }, (_, i) => (i * 3) % 1024),
  ]);
});

test("reconnecting the drawer keeps unconfirmed edits but ends the old pointer", () => {
  const { point, show, receive, messages } = mount();
  point("pointerdown", 24);
  vi.advanceTimersByTime(250);
  point("pointermove", 30);
  show(false);
  show(true);
  receive(1, [-1, 24]);
  point("pointerup", 50);
  vi.advanceTimersByTime(250);
  expect(messages).toEqual([
    { base: 0, ops: [-1, 24] },
    { base: 1, ops: [30] },
  ]);
});
