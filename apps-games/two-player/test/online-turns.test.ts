import { action, type Frame, frame, views } from "@repo/duo-protocol";
import { expect, it, vi } from "vitest";
import { CATALOG, findGame, loadGame } from "../../two-player-shared/src/catalog";
import { Match } from "../../two-player-shared/src/online/match";

for (const [slug, invalid, foreign] of [
  ["bubble-nim", { row: 0, from: 3, to: 2 }, { column: 0 }],
  ["super-tic-tac-toe", { board: 9, cell: 0 }, { cell: 1 }],
  ["mancala", { pit: 6 }, { line: 0 }],
  ["dots-and-boxes", { line: 60 }, { pit: 0 }],
  ["reversi", { cell: 64 }, { row: 1, from: 0, to: 2 }],
  ["four-in-a-row", { column: 7 }, { cell: 2 }],
] as const) {
  it(slug + " validates turns, restores both views and completes a match and rematch", async () => {
    const entry = findGame(CATALOG, slug);
    if (!entry) throw new Error("Missing catalog entry: " + slug);
    const mod = await loadGame(entry);
    let step: FrameRequestCallback = () => {};
    const raf = vi.spyOn(window, "requestAnimationFrame").mockImplementation((fn) => {
      step = fn;
      return 0;
    });
    let time = performance.now();
    const wire = (msg: Frame) => frame.parse(JSON.parse(JSON.stringify(msg)));
    const host: Match = new Match(
      slug,
      "p1",
      1,
      (msg) => guest.receive(wire(msg), false),
      () => {},
      mod,
    );
    const guest: Match = new Match(
      slug,
      "p2",
      1,
      (msg) => host.receive(wire(msg), false),
      () => {},
      mod,
    );
    const check = () => {
      const first = views[slug].parse(host.state?.view);
      expect(first.you).toBe("p1");
      expect(guest.state).toEqual({ ...host.state, view: { ...first, you: "p2" } });
      return first;
    };
    try {
      host.start();
      guest.start();
      expect(action.safeParse(invalid).success).toBe(false);
      for (let i = 0; i < 2000 && host.state?.phase !== "match-end"; i++) {
        if (host.state?.phase !== "playing") {
          time += 100;
          step(time);
          continue;
        }
        const view = check();
        const player = view.turn === "p1" ? host : guest;
        const revision = host.state.revision;
        const move =
          slug === "mancala" && revision === 0
            ? { pit: 2 }
            : slug === "dots-and-boxes" && revision < 4
              ? { line: [0, 5, 30, 31][revision] }
              : host.game.core.legalActions?.(view, view.turn)[0];
        if (!revision) {
          expect(guest.submit(foreign)).toBe(false);
          expect(guest.submit(move)).toBe(true);
          expect(host.state.revision).toBe(0);
        }
        expect(player.submit(invalid)).toBe(false);
        expect(player.submit(move)).toBe(true);
        expect(host.state.revision).toBe(revision + 1);
        const after = check();
        if (slug === "mancala" && revision === 0)
          expect(after).toMatchObject({ turn: "p1", last: { extraTurn: true } });
        if (slug === "dots-and-boxes" && revision === 3)
          expect(after).toMatchObject({ turn: "p2", completed: [0] });
        if (slug === "super-tic-tac-toe" && revision === 0) {
          expect(after).toMatchObject({ forced: 0 });
          expect(guest.submit({ board: 1, cell: 1 })).toBe(true);
          expect(host.state.revision).toBe(1);
        }
        if (revision === 0) {
          host.suspend();
          guest.suspend();
          host.generation++;
          guest.generation++;
          guest.state = null;
          guest.start();
          host.start();
          check();
        }
      }
      expect(host.state?.phase).toBe("match-end");
      check();
      for (const player of [host, guest]) player.rematch(3);
      guest.start();
      host.start();
      check();
      expect(guest.state).toMatchObject({ revision: 0, round: 1, scores: { p1: 0, p2: 0 } });
    } finally {
      host.stop();
      guest.stop();
      raf.mockRestore();
    }
  });
}
