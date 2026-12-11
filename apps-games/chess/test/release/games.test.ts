import {
  BLACK,
  createGame,
  exportPgn,
  HISTORY_LIMIT,
  importPgn,
  isGameOver,
  OPPONENT_RATINGS,
  outcomeFor,
  PERSONA_IDS,
  START_FEN,
  WHITE,
} from "@web-games/chess-core";
import { describe, expect, it } from "vitest";
import {
  controllerFor,
  expectedRating,
  MAX_PLIES,
  open,
  playOut,
  playSan,
  scoreOf,
} from "./driver";

describe("a full game against every persona (zero delay, real services)", () => {
  for (const id of PERSONA_IDS) {
    it(`plays ${id} to a result with the right rating, stats, history and PGN`, async () => {
      const services = await open();
      const before = services.state.save.get();
      const controller = controllerFor(services, "ai", id, WHITE, 11);
      const view = await playOut(controller);
      const finished = view.finished;
      expect(finished).not.toBeNull();
      if (finished === null) return;
      expect(["1-0", "0-1", "1/2-1/2"]).toContain(finished.token);

      const replay = createGame(START_FEN);
      for (const san of view.sans) expect(replay.play(san).ok).toBe(true);
      if (
        ["checkmate", "stalemate", "threefold", "fifty-move", "insufficient-material"].includes(
          finished.reason,
        )
      ) {
        expect(isGameOver(replay.status()), finished.reason).toBe(true);
        expect(replay.result(), finished.reason).toBe(finished.token);
      } else {
        expect(finished.reason).toBe("resign");
        expect(finished.token).toBe("0-1");
        expect(view.sans.length).toBeGreaterThanOrEqual(MAX_PLIES);
      }

      const save = services.state.save.get();
      expect(save.game).toBeNull();
      const record = save.stats.byOpponent[id];
      expect(record.wins + record.draws + record.losses).toBe(1);
      const outcome = outcomeFor(finished.token, WHITE);
      expect([record.wins, record.draws, record.losses]).toEqual([
        outcome === "win" ? 1 : 0,
        outcome === "draw" ? 1 : 0,
        outcome === "loss" ? 1 : 0,
      ]);

      expect(finished.rated).toBe(true);
      const model = expectedRating(
        before.rating.rating,
        0,
        OPPONENT_RATINGS[id],
        scoreOf(finished.token, WHITE),
      );
      expect(save.rating.rating).toBe(model);
      expect(save.rating.ratedGames).toBe(1);
      expect(finished.ratingDelta).toBe(model - before.rating.rating);
      expect(finished.rating).toBe(model);

      const entry = save.history[0];
      expect(entry).toMatchObject({
        opponent: id,
        result: finished.token,
        rated: true,
        playerColor: WHITE,
        ratingChange: model - before.rating.rating,
      });
      const imported = importPgn(entry?.pgn ?? "");
      expect(imported.ok).toBe(true);
      if (!imported.ok) return;
      expect(imported.game.history().map((item) => item.san)).toEqual(view.sans);
      expect(imported.result).toBe(finished.token);
      expect(exportPgn(imported.game, { result: imported.result, tags: imported.tags })).toBe(
        entry?.pgn,
      );
    }, 180000);
  }

  it("plays the same game twice from the same seed", async () => {
    const run = async (): Promise<readonly string[]> => {
      const services = await open();
      return (await playOut(controllerFor(services, "ai", "pip", WHITE, 5))).sans;
    };
    expect(await run()).toEqual(await run());
  });

  it("lets the AI open when the player takes Black and rates the result", async () => {
    const services = await open();
    const view = await playOut(controllerFor(services, "ai", "pip", BLACK, 3));
    expect(view.sans.length).toBeGreaterThan(1);
    expect(view.finished?.rated).toBe(true);
    const save = services.state.save.get();
    expect(save.history[0]?.playerColor).toBe(BLACK);
    expect(save.rating.rating).toBe(
      expectedRating(800, 0, OPPONENT_RATINGS.pip, scoreOf(view.finished?.token ?? "", BLACK)),
    );
  });
});

describe("rating rules", () => {
  it("moves the rating by the Elo amount after a rated resignation", async () => {
    const services = await open();
    const controller = controllerFor(services, "ai", "pip", WHITE, 1);
    await controller.start();
    await playSan(controller, "e4");
    controller.resign();
    expect(controller.view.get().finished).toMatchObject({ rated: true, token: "0-1" });
    expect(services.state.save.get().rating).toMatchObject({
      rating: 776,
      ratedGames: 1,
      peak: 800,
    });
    expect(services.state.save.get().history[0]?.ratingChange).toBe(-24);
  });

  it("leaves the rating alone after a hint", async () => {
    const services = await open();
    const controller = controllerFor(services, "ai", "ravi", WHITE, 2);
    await controller.start();
    expect(controller.requestHint()).toBe(true);
    await playSan(controller, "e4");
    controller.resign();
    const finished = controller.view.get().finished;
    expect(finished).toMatchObject({ rated: false, ratingDelta: null, rating: null });
    const save = services.state.save.get();
    expect(save.rating).toMatchObject({ rating: 800, ratedGames: 0 });
    expect(save.history[0]).toMatchObject({ rated: false, ratingChange: null });
    expect(save.stats.byOpponent.ravi.losses).toBe(1);
  });

  it("leaves the rating alone after a takeback", async () => {
    const services = await open();
    const controller = controllerFor(services, "ai", "odette", WHITE, 4);
    await controller.start();
    await playSan(controller, "d4");
    expect(controller.undo()).toBe(true);
    await playSan(controller, "e4");
    controller.resign();
    expect(controller.view.get().finished?.rated).toBe(false);
    expect(services.state.save.get().rating).toMatchObject({ rating: 800, ratedGames: 0 });
  });

  it("never rates pass and play", async () => {
    const services = await open();
    const controller = controllerFor(services, "pass", null, WHITE, 6);
    await controller.start();
    for (const san of ["e4", "e5", "Qh5", "Nc6", "Bc4", "Nf6", "Qxf7#"]) {
      await playSan(controller, san);
    }
    const finished = controller.view.get().finished;
    expect(finished).toMatchObject({ token: "1-0", reason: "checkmate", rated: false });
    const save = services.state.save.get();
    expect(save.rating).toMatchObject({ rating: 800, ratedGames: 0 });
    expect(save.stats.passGames).toBe(1);
    expect(save.history[0]).toMatchObject({ opponent: "pass", moves: 4, result: "1-0" });
  });

  it("applies K 32 for 20 games and K 20 afterwards", async () => {
    const services = await open();
    let rating = 800;
    for (let game = 0; game < 22; game += 1) {
      const controller = controllerFor(services, "ai", "pip", WHITE, game);
      await controller.start();
      controller.resign();
      rating = expectedRating(rating, game, OPPONENT_RATINGS.pip, 0);
      expect(services.state.save.get().rating.rating, `game ${game + 1}`).toBe(rating);
    }
    expect(services.state.save.get().rating.ratedGames).toBe(22);
  });
});

describe("history", () => {
  it("keeps the last 30 finished games, newest first, each with an importable PGN", async () => {
    const services = await open();
    for (let game = 0; game < HISTORY_LIMIT + 2; game += 1) {
      const controller = controllerFor(services, "pass", null, WHITE, game);
      await controller.start();
      await playSan(controller, game % 2 === 0 ? "e4" : "d4");
      controller.resign();
    }
    const history = services.state.save.get().history;
    expect(history).toHaveLength(HISTORY_LIMIT);
    expect(history[0]?.id).toBe("2026-12-10-32");
    expect(history[HISTORY_LIMIT - 1]?.id).toBe("2026-12-10-3");
    expect(new Set(history.map((item) => item.id)).size).toBe(HISTORY_LIMIT);
    for (const entry of history) {
      const imported = importPgn(entry.pgn);
      expect(imported.ok, entry.id).toBe(true);
      expect(imported.ok && imported.game.history().length).toBe(1);
    }
    expect(services.state.save.get().stats.passGames).toBe(HISTORY_LIMIT + 2);
  });
});
