import { createRng } from "@web-games/kit";
import { render } from "preact";
import { expect, it } from "vitest";
import { CATALOG, findGame } from "../../two-player-shared/src/catalog";
import { mountApp } from "../../two-player-shared/test/helpers";

it.each([
  ["reel-race", { points: { p1: 18, p2: 24 }, result: "p2" }, "First to 25!"],
  ["cheese-dash", { scores: { p1: 0, p2: 3 }, winner: "p2" }, "5 cheese!"],
  ["hoop-flap", { baskets: { p1: 0, p2: 9 }, winner: "p2" }, "First to 10!"],
] as const)("%s does not claim either player reached the target on a timed finish", async (slug, final, claim) => {
  const entry = findGame(CATALOG, slug);
  if (!entry) throw Error(slug);
  const {
    game: { core, Seat },
  } = await entry.load();
  const app = await mountApp();
  const root = document.createElement("div");
  const state = core.init({
    firstSeat: "p1",
    seed: 1,
    rng: createRng(1),
    options: {},
    mode: "friend",
    level: null,
  });
  try {
    for (const seat of ["p1", "p2"] as const) {
      const view = { ...(core.view(state, seat) as object), ...final };
      const draw = (online: boolean) =>
        render(
          <Seat
            online={online}
            seat={seat}
            phase="match-end"
            view={view}
            mode="friend"
            isBot={false}
            submit={() => false}
            scores={{ p1: 0, p2: 1 }}
            size={{ width: 390, height: 752 }}
            feel={app.services.feel}
            reducedMotion
          />,
          root,
        );
      draw(false);
      const caption = seat === "p2" ? claim : "got there first";
      expect(root.textContent).toContain(caption);
      draw(true);
      expect(root.textContent).not.toContain(caption);
    }
  } finally {
    render(null, root);
    render(null, app.host);
    app.host.remove();
  }
});
