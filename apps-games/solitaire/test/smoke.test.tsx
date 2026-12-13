import { render } from "preact";
import { afterEach, describe, expect, it } from "vitest";
import { App } from "../src/App";
import { GAME_TAGLINE, GAME_TITLE } from "../src/brand";

describe("solitaire app shell", () => {
  afterEach(() => {
    document.body.replaceChildren();
  });

  it("renders the boot screen with the brand name and tagline", () => {
    const host = document.createElement("div");
    document.body.append(host);
    render(<App />, host);
    expect(host.querySelector("[data-screen='boot']")).not.toBeNull();
    expect(host.querySelector("h1")?.textContent).toBe(GAME_TITLE);
    expect(host.querySelector("p")?.textContent).toBe(GAME_TAGLINE);
  });
});
