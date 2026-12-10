import { render } from "preact";
import { afterEach, describe, expect, it } from "vitest";
import { App } from "../src/App";
import { GAME_TITLE } from "../src/brand";

describe("chess app shell", () => {
  afterEach(() => {
    document.body.replaceChildren();
  });

  it("renders the home screen with the game title", () => {
    const host = document.createElement("div");
    document.body.append(host);
    render(<App />, host);
    expect(host.querySelector("[data-screen='home']")).not.toBeNull();
    expect(host.querySelector("h1")?.textContent).toBe(GAME_TITLE);
  });
});
