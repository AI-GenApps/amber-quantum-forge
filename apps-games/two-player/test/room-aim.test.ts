import type { Seat } from "@repo/duo-protocol";
import { createRng } from "@web-games/kit";
import { expect, it } from "vitest";
import { CATALOG, findGame } from "../../two-player-shared/src/catalog";
import { releaseHeld } from "../../two-player-shared/src/online/held";

it.each([
  "bullseye-bow",
  "dart-board",
  "snow-fight",
  "flick-soccer",
  "putt-shot",
  "mini-golf",
  "power-kick-golf",
  "carrom",
  "pool-8",
  "sling-puck",
  "bow-rush",
  "castle-smash",
  "hoops-duel",
] as const)("%s keeps the turn and fires nothing on interruption", async (slug) => {
  const entry = findGame(CATALOG, slug);
  if (!entry) throw Error(slug);
  const {
    game: { core },
  } = await entry.load();
  for (const seat of ["p1", "p2"] as const) {
    const rng = createRng(1);
    const init = () =>
      core.init({ seed: 1, firstSeat: seat, mode: "friend", level: null, rng, options: {} });
    let game = init();
    if (slug === "hoops-duel") {
      for (let i = 0; i < 20 && (game as { server: Seat }).server !== seat; i++) game = init();
      expect(game).toMatchObject({ ball: { holder: seat } });
    }
    const submit = (who: Seat, action: unknown) => {
      expect(who).toBe(seat);
      expect(core.isLegal(game, seat, action)).toBe(true);
      game = core.apply(game, seat, action, { rng });
      return true;
    };
    const before = structuredClone(game);
    const actor = core.actor(game);
    const hold = () => {
      if (slug === "castle-smash") return submit(seat, { type: "charge", on: true });
      if (slug === "hoops-duel") return submit(seat, { type: "steer", x: 1, y: 0 });
      if (slug === "bow-rush") return submit(seat, { type: "draw", x: 20 });
      submit(seat, { type: "aim", dx: -10, dy: 45, disc: 0, puck: seat === "p1" ? 0 : 4 });
      if (slug === "power-kick-golf") submit(seat, { type: "hold" });
    };
    hold();
    expect(game).not.toEqual(before);
    releaseHeld(slug, { submit, view: () => core.view(game, seat) }, seat);
    expect(core.actor(game)).toBe(actor);
    if (slug === "castle-smash")
      expect(game).toMatchObject({
        cannons: { [seat]: { held: false, charge: 0, shots: 0, ball: null, reload: 0 } },
      });
    else if (slug === "bow-rush")
      expect(game).toMatchObject({ lanes: { [seat]: { drawStart: null, arrow: null, shots: 0 } } });
    else if (slug === "carrom") expect(game).toEqual({ ...(before as object), stage: "aim" });
    else expect(game).toEqual(before);
    const cleared = game;
    hold();
    expect(game).not.toEqual(cleared);
  }
});
