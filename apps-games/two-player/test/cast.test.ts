import { expect, test } from "vitest";
import { request, response } from "../../two-player-shared/src/online/cast/protocol";
import { button } from "../../two-player-shared/src/online/cast/sender";

const id = crypto.randomUUID();
const reply = { request: id, code: "ABC234", until: 2000 };
test("Cast only answers a pairing request", () => {
  expect(request({ request: id })).toBe(id);
  for (const data of [null, {}, "stop", { request: 5 }, { request: id, secret: "" }, reply])
    expect(request(data)).toBeUndefined();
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
