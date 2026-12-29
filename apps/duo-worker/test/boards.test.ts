import { expect, test } from "bun:test";
import { boards } from "@repo/duo-protocol/games";
import { move, tableView } from "@repo/duo-protocol/table";
import { validRound } from "../src/saved-round";
import { advance, cores, project, start } from "../src/table";

for (const game of boards)
  for (const opening of [1, 2]) {
    test(`${game} plays through server moves, opening ${opening}`, () => {
      const seats = [1, 4];
      let t = start(game, seats, opening);
      const core = cores[game];
      expect(t.turn).toBe(seats[opening - 1]!);
      for (let i = 0; i < 500 && t.turn !== null; i++) {
        const who = t.turn === 1 ? "p1" : "p2";
        const moves = core.legalActions?.(t.state, who) ?? [];
        const action =
          moves.find((a) => typeof a === "object" && a && "type" in a && a.type === "score") ??
          moves[0];
        const c = move.parse({
          type: "move",
          seq: t.seq,
          action,
          generation: opening,
          revision: 1,
        });
        expect(advance(t, t.turn === 1 ? 4 : 1, c)).toBeFalse();
        expect(advance(t, t.turn, c)).toBeTrue();
        expect(advance(t, t.turn ?? 1, c)).toBeFalse();
        t = structuredClone(t);
        expect(validRound(t, seats, t.turn === null)).toBeTrue();
        for (const seat of seats) {
          const raw = JSON.stringify(project(t, seat));
          expect(raw.length).toBeLessThan(40000);
          const v = tableView.parse(JSON.parse(raw));
          expect(v.view).toHaveProperty("you", seat === 1 ? "p1" : "p2");
        }
      }
      expect(t.turn).toBeNull();
    });
  }
