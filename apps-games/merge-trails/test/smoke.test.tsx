import { render } from "preact";
import { describe, expect, it } from "vitest";
import { App } from "../src/App";
import { GAME_TITLE } from "../src/brand";

describe("merge-trails boot screen", () => {
  it("renders the game name", () => {
    const host = document.createElement("div");
    render(<App />, host);
    expect(host.querySelector("h1")?.textContent).toBe(GAME_TITLE);
  });
});
