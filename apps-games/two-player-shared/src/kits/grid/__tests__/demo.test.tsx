import { createRng } from "@web-games/kit";
import { lineThreeCore } from "@web-games/two-player-core/kits/grid";
import { createMatchRunner } from "@web-games/two-player-core/match";
import { afterEach, describe, expect, it } from "vitest";
import { click, mount, settle } from "./helpers";
import { LineThreeSeat } from "./LineThreeSeat";

let current: ReturnType<typeof mount> | null = null;
afterEach(() => {
  current?.unmount();
  current = null;
});

describe("grid kit demo: Line Three on screen, a person against the bot", () => {
  it("plays a whole match: taps on the board become actions, the bot answers through the runner", async () => {
    const runner = createMatchRunner({
      core: lineThreeCore,
      seed: 12,
      mode: "bot",
      level: 2,
      makeRng: createRng,
    });
    const draw = () => {
      const { game, match } = runner.state();
      const view = runner.view("p1");
      if (!game || !view) return;
      const playing = match.phase === "playing";
      const mine = playing && lineThreeCore.actor(game) === "p1";
      const next = (
        <LineThreeSeat
          seat="p1"
          view={view}
          actions={mine ? (lineThreeCore.legalActions?.(game, "p1") ?? []) : []}
          enabled={mine}
          submit={(action) => {
            const accepted = runner.submit("p1", action);
            draw();
            return accepted;
          }}
        />
      );
      if (current) current.rerender(next);
      else current = mount(next);
    };

    const playerToMove = () => {
      const { game, match } = runner.state();
      return (
        match.phase === "match-end" ||
        (match.phase === "playing" && game !== null && lineThreeCore.actor(game) === "p1")
      );
    };

    runner.begin();
    let guard = 0;
    let tapped = 0;
    while (runner.state().match.phase !== "match-end" && guard < 5000) {
      guard += 1;
      // Run the clock (countdowns, the bot's thinking time) until the player may act again.
      for (let i = 0; i < 600 && !playerToMove(); i += 1) runner.tick();
      draw();
      await settle();
      const host = current?.host;
      const first = host?.querySelector(".grid-tap");
      if (host && first) {
        // The player taps the first free cell on the board.
        const board = host.querySelector('[data-testid="board-p1"]');
        expect(board?.getAttribute("data-disabled")).toBeNull();
        click(first);
        tapped += 1;
        await settle();
      }
    }
    expect(runner.state().match.phase).toBe("match-end");
    expect(tapped).toBeGreaterThanOrEqual(2);
    expect(runner.log().some((entry) => entry.bot)).toBe(true);
    expect(runner.log().filter((entry) => !entry.bot)).toHaveLength(tapped);
  });

  it("shows the board but takes no taps while the bot is thinking", async () => {
    const runner = createMatchRunner({
      core: lineThreeCore,
      seed: 3,
      mode: "bot",
      level: 1,
      makeRng: createRng,
    });
    runner.begin();
    for (let i = 0; i < 20 && runner.state().match.phase !== "playing"; i += 1) runner.tick();
    const view = runner.view("p1");
    if (!view) throw new Error("no view");
    current = mount(
      <LineThreeSeat seat="p1" view={view} actions={[]} enabled={false} submit={() => false} />,
    );
    await settle();
    expect(current.host.querySelectorAll(".grid-tap")).toHaveLength(0);
    expect(
      current.host.querySelector('[data-testid="board-p1"]')?.getAttribute("data-disabled"),
    ).toBe("true");
  });
});
