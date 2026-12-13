import { afterEach, describe, expect, it } from "vitest";
import { GAME_TITLE } from "../src/brand";
import { byText, click, makeEnv, mount, settle, unmount } from "./helpers/env";

let current: ReturnType<typeof makeEnv> | null = null;
afterEach(() => {
  if (current) unmount(current);
  current = null;
});

describe("first launch", () => {
  it("shows onboarding with the game name as the h1, then home after Start", async () => {
    current = makeEnv();
    await mount(current);
    expect(current.host.querySelector("h1")?.textContent).toBe(GAME_TITLE);
    expect(current.host.querySelector("[data-screen='onboarding']")).not.toBeNull();
    await click(byText(current.host, "Next"));
    await click(byText(current.host, "Next"));
    await click(byText(current.host, "Start playing"));
    expect(current.host.querySelector("[data-screen='home']")).not.toBeNull();
    expect(current.env.profile.get().meta.onboarded).toBe(true);
  });

  it("skips onboarding on later launches", async () => {
    current = makeEnv();
    await mount(current);
    await click(byText(current.host, "Skip"));
    await current.env.profile.flush();
    unmount(current);
    const again = makeEnv({ adapter: current.adapter });
    current = again;
    await mount(again);
    expect(again.host.querySelector("[data-screen='home']")).not.toBeNull();
    await settle();
  });
});
