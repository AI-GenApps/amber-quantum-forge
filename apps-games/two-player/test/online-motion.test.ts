import { expect, it } from "vitest";
import { PaddleStream } from "../../two-player-shared/src/online/motion";

it.each([0, 2, 5])("coalesces and refreshes held inputs at %i percent loss", (loss) => {
  const stream = new PaddleStream();
  let delivered = 0;
  for (let n = 0; n < 100; n++) {
    stream.hold({ type: "move", x: 0, y: 10 });
    stream.hold({ type: "move", x: n, y: 15 });
    const packet = stream.sample(n * 20);
    expect(packet).toEqual({ type: "move", x: n, y: 15 });
    expect(stream.sample(n * 20)).toBeNull();
    if ((n * 37) % 100 >= loss) {
      stream.received(n * 20, true);
      delivered++;
    }
    expect(stream.expired(n * 20)).toBe(false);
  }
  expect(delivered).toBe(100 - loss);
  expect(stream.sample(2090)).toEqual({ type: "move", x: 99, y: 15 });
  expect(stream.expired(2400)).toBe(true);
  stream.clear();
  expect(stream.sample(2600)).toBeNull();
});
