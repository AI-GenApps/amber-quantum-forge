import { render } from "preact";
import { afterEach, describe, expect, it } from "vitest";
import { GameHint, GameScore, TurnPrompt } from "../../two-player-shared/src/layout";
import {
  opponentName,
  sideName,
  sidePossessive,
  sideSays,
  turnText,
} from "../../two-player-shared/src/shell/seats";

afterEach(() => document.body.replaceChildren());

describe("seat names", () => {
  it("says Red and Blue between friends and You and Bot against the bot", () => {
    expect([sideName("friend", "p1"), sideName("friend", "p2")]).toEqual(["Red", "Blue"]);
    expect([sideName("bot", "p1"), sideName("bot", "p2")]).toEqual(["You", "Bot"]);
    expect(opponentName("friend", "p2")).toBe("Red");
    expect(opponentName("bot", "p1")).toBe("Bot");
    expect(sidePossessive("bot", "p1")).toBe("Your");
    expect(sidePossessive("friend", "p2")).toBe("Blue's");
    expect(sideSays("bot", "p1", "win", "wins")).toBe("You win");
    expect(sideSays("friend", "p1", "win", "wins")).toBe("Red wins");
    expect(turnText("friend", "p1", "p1")).toBe("Your turn");
    expect(turnText("friend", "p1", "p2")).toBe("Blue's turn");
    expect(turnText("bot", "p1", "p2")).toBe("Bot's turn");
  });
});

describe("in-game text", () => {
  it("keeps the caller's test id and extra class, and labels the number", () => {
    const host = document.createElement("div");
    document.body.append(host);
    render(
      <>
        <GameScore label="Goals" value={2} of={5} corner="right" data-testid="goals" />
        <TurnPrompt data-testid="prompt" class="mine">
          Your turn
        </TurnPrompt>
        <GameHint data-testid="hint">Tap</GameHint>
      </>,
      host,
    );
    const at = (id: string) => host.querySelector(`[data-testid='${id}']`);
    expect(at("goals")?.textContent).toBe("Goals2/ 5");
    expect(at("goals")?.className).toBe("duo-hud duo-hud--score duo-hud--right");
    expect(at("prompt")?.className).toBe("duo-hud duo-hud--prompt mine");
    expect(at("prompt")?.getAttribute("role")).toBe("status");
    expect(at("hint")?.className).toBe("duo-hud duo-hud--hint");
  });
});
