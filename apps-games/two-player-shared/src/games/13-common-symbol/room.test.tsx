import { createRng } from "@web-games/kit";
import { commonSymbols, core } from "@web-games/two-player-core/games/13-common-symbol";
import { otherSeat } from "@web-games/two-player-core/match";
import { render } from "preact";
import { expect, it, vi } from "vitest";
import { mountApp } from "../../../test/helpers";
import { CommonSeat } from "./CommonSeat";

it.each([
  "p1",
  "p2",
] as const)("shows both cards and accepts only %s's own match in a room", async (seat) => {
  const { services } = await mountApp();
  const root = document.createElement("div");
  const rng = createRng(123);
  const state = core.init({
    firstSeat: "p1",
    seed: 123,
    rng,
    mode: "friend",
    level: null,
    options: {},
  });
  const view = core.view(state, seat);
  const rival = otherSeat(seat);
  const [symbol] = commonSymbols(view.cards[seat], view.cards[rival]);
  const submit = vi.fn(() => true);
  for (const size of [
    { width: 320, height: 476 },
    { width: 844, height: 298 },
  ]) {
    render(
      <CommonSeat
        online
        view={view}
        seat={seat}
        phase="playing"
        mode="friend"
        isBot={false}
        scores={view.scores}
        submit={submit}
        size={size}
        feel={services.feel}
        reducedMotion
      />,
      root,
    );
    expect(root.querySelector(".cs-score")).toBeNull();
    expect(root.querySelectorAll(".cs-card--reference .cs-sym")).toHaveLength(8);
    expect(root.querySelectorAll(".cs-card--reference button")).toHaveLength(0);
    expect(root.querySelectorAll("button:not([disabled])")).toHaveLength(8);
    const tap = (who: typeof seat) =>
      root
        .querySelector(`[data-testid="cs-sym-${who}-${symbol}"]`)
        ?.dispatchEvent(new PointerEvent("pointerdown", { bubbles: true, pointerId: 1 }));
    tap(rival);
    expect(submit).not.toHaveBeenCalled();
    tap(seat);
    expect(submit).toHaveBeenCalledExactlyOnceWith({ type: "tap", symbol });
    submit.mockClear();
    render(null, root);
  }
});
