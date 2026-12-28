import { createRng } from "@web-games/kit";
import { type DashAction, dashCore } from "@web-games/two-player-core/kits/card";
import { createMatchRunner } from "@web-games/two-player-core/match";
import { afterEach, describe, expect, it } from "vitest";
import { DashSeat } from "./DashSeat";
import { click, mount, settle } from "./helpers";

let current: ReturnType<typeof mount> | null = null;
afterEach(() => {
  current?.unmount();
  current = null;
});

describe("card and dice kit demo: Dice Dash on screen, a person against the bot", () => {
  it("plays a whole match: roll, hold, pick a row by tapping, the bot answers through the runner", async () => {
    const runner = createMatchRunner({
      core: dashCore,
      seed: 31,
      mode: "bot",
      level: 2,
      makeRng: createRng,
    });
    const draw = () => {
      const view = runner.view("p1");
      if (!view) return;
      const { match, game } = runner.state();
      const enabled = match.phase === "playing" && game !== null && dashCore.actor(game) === "p1";
      const next = (
        <DashSeat
          seat="p1"
          view={view}
          enabled={enabled}
          submit={(action: DashAction) => {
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
        (match.phase === "playing" && game !== null && dashCore.actor(game) === "p1")
      );
    };

    runner.begin();
    let guard = 0;
    let rolls = 0;
    let picks = 0;
    let holds = 0;
    while (runner.state().match.phase !== "match-end" && guard < 5000) {
      guard += 1;
      // Run the clock (countdowns, the bot's thinking time) until the player may act again.
      for (let i = 0; i < 600 && !playerToMove(); i += 1) runner.tick();
      draw();
      await settle();
      const host = current?.host;
      if (!host) continue;
      const roll = host.querySelector<HTMLButtonElement>('[data-testid="roll"]');
      if (roll && !roll.disabled && roll.textContent?.startsWith("Roll (")) {
        click(roll);
        rolls += 1;
        await settle();
        const die = host.querySelector<HTMLButtonElement>('[data-testid="die-slot-0"]');
        if (die && !die.disabled) {
          click(die);
          holds += 1;
          await settle();
        }
        const again = host.querySelector<HTMLButtonElement>('[data-testid="roll"]');
        if (again && !again.disabled) {
          click(again);
          rolls += 1;
          await settle();
        }
        const pick = host.querySelector(".scoresheet__pick");
        if (pick) {
          click(pick);
          picks += 1;
          await settle();
        }
      }
    }
    expect(runner.state().match.phase).toBe("match-end");
    expect(rolls).toBeGreaterThanOrEqual(5);
    expect(holds).toBeGreaterThanOrEqual(1);
    expect(picks).toBeGreaterThanOrEqual(5);
    expect(runner.log().some((entry) => entry.bot)).toBe(true);
    // Neither seat ever sees the deck order: the view carries only a count.
    expect(JSON.stringify(runner.view("p2"))).not.toContain('"deck"');
  });

  it("takes no taps while the bot plays", async () => {
    const runner = createMatchRunner({
      core: dashCore,
      seed: 2,
      mode: "bot",
      level: 1,
      makeRng: createRng,
    });
    runner.begin();
    for (let i = 0; i < 20 && runner.state().match.phase !== "playing"; i += 1) runner.tick();
    const view = runner.view("p1");
    if (!view) throw new Error("no view");
    current = mount(<DashSeat seat="p1" view={view} enabled={false} submit={() => false} />);
    await settle();
    expect((current.host.querySelector('[data-testid="roll"]') as HTMLButtonElement).disabled).toBe(
      true,
    );
    expect(current.host.querySelectorAll(".scoresheet__pick")).toHaveLength(0);
  });
});
