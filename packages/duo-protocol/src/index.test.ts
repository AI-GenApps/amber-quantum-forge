import { expect, it } from "vitest";
import { accepts, decode, type Frame, frame, signal } from "./index";

it("rejects malformed, oversized and cross-channel data", () => {
  const valid = { type: "ready", generation: 1 };
  expect(decode(frame, JSON.stringify(valid))).toEqual(valid);
  for (const value of [
    "{",
    null,
    JSON.stringify({ ...valid, generation: -1 }),
    JSON.stringify({ ...valid, seat: "p2" }),
    " ".repeat(17000),
  ])
    expect(decode(frame, value)).toBeNull();
  expect(signal.safeParse(valid).success).toBe(false);
  expect(accepts("air-hockey", { cell: 1 })).toBe(false);
});
function harness(skew: number) {
  let time = 0;
  const pending: { at: number; frame: Frame }[] = [];
  return {
    host: () => time,
    guest: () => time + skew,
    send: (frame: Frame, delay: number | null) => {
      if (delay !== null) pending.push({ at: time + delay, frame });
    },
    advance: (ms: number) => {
      time += ms;
      pending.sort((a, b) => a.at - b.at);
      return pending
        .splice(0, pending.filter((item) => item.at <= time).length)
        .map((item) => item.frame);
    },
  };
}
it("models skew, delay, loss and reordering", () => {
  const h = harness(-30);
  const send = (generation: number, delay: number | null) =>
    h.send({ generation, type: "ready" }, delay);
  send(1, 80);
  send(2, null);
  send(3, 10);
  expect(h.advance(20)[0]?.generation).toBe(3);
  expect(h.guest() - h.host()).toBe(-30);
  expect(h.advance(60)).toEqual([{ generation: 1, type: "ready" }]);
});

it("keeps the shared cell action bounded by game", () => {
  expect(accepts("tic-tac-toe", { cell: 9 })).toBe(false);
  expect(accepts("reversi", { cell: 63 })).toBe(true);
  expect(accepts("four-in-a-row", { cell: 1 })).toBe(false);
});
