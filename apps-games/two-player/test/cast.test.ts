import { expect, test, vi } from "vitest";
import { request, response } from "../../two-player-shared/src/online/cast/protocol";
import {
  button,
  message,
  pairingCode,
  type Sender,
} from "../../two-player-shared/src/online/cast/sender";

const id = crypto.randomUUID();
const reply = { request: id, code: "ABC234", until: 2000 };
test("Cast only answers a pairing request", () => {
  expect(request({ request: id })).toBe(id);
  for (const data of [null, {}, "stop", { request: 5 }, { request: id, secret: "" }, reply])
    expect(request(data)).toBeUndefined();
});
test("Only a matching request alone signals an occupied receiver", () => {
  expect(response(JSON.stringify({ request: id }), id, 1000)).toBeNull();
  expect(response(JSON.stringify({ request: id, extra: true }), id, 1000)).toBeUndefined();
});
test("Cast accepts a fresh matching TV code only", () => {
  expect(response(JSON.stringify(reply), id, 1000)).toBe("ABC234");
  for (const data of [
    null,
    {},
    { ...reply, request: crypto.randomUUID() },
    { ...reply, code: "OOOOOO" },
    { ...reply, code: "ABC23" },
    { ...reply, until: 1000 },
    { ...reply, until: 200000 },
    { ...reply, invite: "" },
  ])
    expect(response(JSON.stringify(data), id, 1000)).toBeUndefined();
  expect(response("{", id, 1000)).toBeUndefined();
});
test("Cast hides without devices and keeps the session control during discovery", () => {
  expect(button(undefined, false)).toBeNull();
  expect(button({ available: false }, false)).toBeNull();
  expect(button({ available: true }, false)).toBe("Cast");
  expect(button({ available: false }, true)).toBe("Connecting…");
  expect(button({ available: false, name: "Den" }, false)).toBe("Stop casting");
});

test("Cast retries until a fresh code arrives and stops polling after cancellation", async () => {
  vi.useFakeTimers();
  try {
    const send = vi.fn(async (_raw: string) => {});
    const sender: Sender = {
      send,
      choose: async () => {},
      stop: async () => {},
      watch: () => () => {},
    };
    const controller = new AbortController();
    const code = pairingCode(sender, controller.signal);
    const first = send.mock.calls[0];
    if (!first) throw Error("Missing pairing request");
    const data = JSON.parse(first[0]);
    expect(Object.keys(data)).toEqual(["request"]);
    vi.advanceTimersByTime(750);
    message(JSON.stringify({ ...data, code: reply.code, until: Date.now() }));
    vi.advanceTimersByTime(750);
    expect(send).toHaveBeenCalledTimes(3);
    message(JSON.stringify({ ...data, code: reply.code, until: Date.now() + 10000 }));
    await expect(code).resolves.toBe(reply.code);
    const next = pairingCode(sender, controller.signal);
    controller.abort();
    await expect(next).rejects.toThrow("interrupted");
    vi.advanceTimersByTime(15000);
    expect(send).toHaveBeenCalledTimes(4);
  } finally {
    vi.useRealTimers();
  }
});
