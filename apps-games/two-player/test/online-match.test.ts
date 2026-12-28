import { type Frame, views } from "@repo/duo-protocol";
import { expect, it, vi } from "vitest";
import { game as ticTacToe } from "../../two-player-shared/src/games/33-tic-tac-toe";
import { Match } from "../../two-player-shared/src/online/match";

it("rejects stale, illegal and duplicate inputs without leaking runner state", () => {
  const sent: Frame[] = [];
  let step: FrameRequestCallback = () => {};
  const raf = vi.spyOn(window, "requestAnimationFrame").mockImplementation((fn) => {
    step = fn;
    return 0;
  });
  const host = new Match(
    "tic-tac-toe",
    "p1",
    3,
    (m) => sent.push(m),
    () => {},
    ticTacToe,
  );
  try {
    host.start();
    const start = performance.now();
    for (let n = 1; n < 40; n++) step(start + n * 100);
    expect(host.submit({ cell: 0 })).toBe(true);
    const input: Frame = {
      type: "input",
      action: { cell: 1 },
      generation: 3,
      revision: 1,
      seq: 1,
      at: 0,
      round: 1,
    };
    host.receive({ ...input, generation: 2 }, false);
    host.receive({ ...input, round: 2 }, false);
    host.receive({ ...input, seq: 2, action: { cell: 0 } }, false);
    expect(host.state?.revision).toBe(1);
    host.receive({ ...input, seq: 3 }, false);
    host.receive({ ...input, seq: 3 }, false);
    expect(host.state?.revision).toBe(2);
    for (const frame of sent)
      if (frame.type === "state") {
        expect(views["tic-tac-toe"].parse(frame.state.view).you).toBe("p2");
        expect(frame.state).not.toHaveProperty("game");
        expect(frame.state).not.toHaveProperty("seed");
      }
  } finally {
    host.stop();
    raf.mockRestore();
  }
});
