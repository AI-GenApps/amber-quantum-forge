import { createRngFromState } from "@web-games/kit";
import { createMatchRunner } from "@web-games/two-player-core";
import { expect, it } from "vitest";
import { CATALOG, loadGame } from "../../two-player-shared/src/catalog";
import { makeGameRng } from "../../two-player-shared/src/loop/rng";

it.each(
  CATALOG,
)("restores a structured-cloned $slug game without advancing the clock", async (entry) => {
  const { core, options } = await loadGame(entry);
  for (const mode of entry.hasBot ? (["friend", "bot"] as const) : (["friend"] as const)) {
    const fresh = () =>
      createMatchRunner({
        core,
        mode,
        seed: 42,
        makeRng: makeGameRng,
        gameOptions: options ?? {},
        ...(mode === "bot" ? { level: 2 as const } : {}),
      });
    const before = fresh();
    before.begin();
    for (let i = 0; i < 300 && before.state().match.phase === "countdown"; i++) before.tick();
    before.tick();
    const snap = before.state();
    if (core.kind === "turn" && snap.game) {
      const action = core.legalActions?.(snap.game, "p1")[0];
      if (action !== undefined) before.submit("p1", action);
    }
    const save = structuredClone(before.checkpoint());
    const after = fresh();
    const events: string[] = [];
    after.subscribe((e) => events.push(e.type));
    after.restore(save, createRngFromState);
    after.tick();
    expect(after.checkpoint()).toEqual({ ...save, match: { ...save.match, paused: true } });
    expect(events).toEqual([]);
    after.resume();
    expect(after.view("p1")).toEqual(before.view("p1"));
    expect(after.view("p2")).toEqual(before.view("p2"));
  }
});
