import { recordGameEvent } from "@web-games/kit";
import { afterEach, describe, expect, it, vi } from "vitest";
import { suggestInstrument } from "../../src/screens/returnVisit";
import { START_MS, seedProfile } from "../session/harness";
import { cleanup, goTab, renderApp } from "./harness";

vi.mock("@web-games/kit", async (original) => ({
  ...(await original<typeof import("@web-games/kit")>()),
  recordGameEvent: vi.fn(),
}));

afterEach(() => {
  cleanup();
  vi.clearAllMocks();
});

function returning(seconds: number, telescope = 10, starlight = 0) {
  return {
    game: { owned: { telescope }, starlight },
    profile: { lastSeenMs: START_MS - seconds * 1000 },
  };
}

describe("return visit", () => {
  it("only suggests unlocked single purchases and prefers a new instrument", () => {
    expect(suggestInstrument(seedProfile(returning(0, 0, 14)))).toBeUndefined();
    expect(suggestInstrument(seedProfile(returning(0, 0, 1e9)))?.id).toBe("telescope");
    expect(suggestInstrument(seedProfile(returning(0, 10, 100)))?.id).toBe("lens");
  });

  it.each([
    [59, 10],
    [3600, 0],
  ])("skips an ineligible return after %is with %i telescopes", async (seconds, count) => {
    const r = await renderApp({ seed: returning(seconds, count) });
    expect(r.qa("[data-sheet='welcome-back']")).toHaveLength(0);
    expect(recordGameEvent).not.toHaveBeenCalled();
    await r.unmount();
  });

  it("shows a quiet note without an unaffordable purchase link", async () => {
    const r = await renderApp({ seed: returning(60, 1) });
    expect(r.q(".co-return__note").textContent).toContain("A little light");
    expect(r.qa(".co-return button")).toHaveLength(1);
    await r.click(r.q(".co-return button"));
    expect(recordGameEvent).toHaveBeenLastCalledWith("return_summary_dismissed", {
      duration: "under_1h",
      capped: 0,
      suggested: 0,
      dwell: "under_2s",
    });
    await r.unmount();
  });

  it("credits once and holds the recommendation steady through a second resume", async () => {
    const r = await renderApp({ seed: returning(60, 1, 200) });
    const balance = r.harness.session.snapshot().profile.game.starlight;
    r.lifecycle.resume();
    await r.flush();
    expect(r.harness.session.snapshot().profile.game.starlight).toBe(balance);
    expect(recordGameEvent).toHaveBeenCalledExactlyOnceWith("return_summary_shown", {
      duration: "under_1h",
      capped: 0,
      suggested: 1,
    });
    expect(r.q(".co-return__note").textContent).toContain("brass");
    expect(r.q(".co-return button").textContent).not.toMatch(/newly/i);
    await r.unmount();
  });

  it("reports the actual credit on capped returns with motion off", async () => {
    const r = await renderApp({
      seed: returning(12 * 3600),
      props: { systemReducedMotion: () => true },
    });
    expect(r.q(".co-return__note").textContent).toContain("Eight hours");
    expect(r.q(".co-return__details").textContent).toContain("12h 00m");
    expect(r.q("[data-gained]").getAttribute("data-gained")).toBe("28800");
    expect(r.q("[data-gained] [aria-hidden]").textContent).toBe(
      r.q("[data-gained] .co-sr-only").textContent,
    );
    expect(r.qa(".co-return__trail")).toHaveLength(0);
    expect(recordGameEvent).toHaveBeenCalledWith("return_summary_shown", {
      duration: "over_8h",
      capped: 1,
      suggested: 1,
    });
    await r.unmount();
  });

  it("opens Build without a purchase and attributes only the first matching buy", async () => {
    const r = await renderApp({ seed: returning(7200) });
    const balance = r.harness.session.snapshot().profile.game.starlight;
    expect(r.q(".co-return button").textContent).toContain("Lens Array");
    r.harness.clock.advance(5000);
    await r.click(r.q(".co-return button"));
    expect(r.harness.session.snapshot().profile.game.starlight).toBe(balance);
    expect(r.q("[data-suggested]").getAttribute("data-instrument")).toBe("lens");
    expect(recordGameEvent).toHaveBeenLastCalledWith("return_build_opened", {
      instrument: "lens",
      dwell: "2s_to_10s",
    });
    await r.click(r.q("[data-buy=telescope]"));
    expect(recordGameEvent).toHaveBeenCalledTimes(2);
    await r.click(r.q("[data-buy=lens]"));
    await r.click(r.q("[data-buy=lens]"));
    expect(recordGameEvent).toHaveBeenCalledTimes(3);
    expect(recordGameEvent).toHaveBeenLastCalledWith("return_purchase_completed", {
      instrument: "lens",
    });
    expect(r.qa("[data-suggested]")).toHaveLength(0);
    await r.unmount();
  });

  it("clears a pending return when the player starts over", async () => {
    const r = await renderApp({ start: "title", seed: returning(7200) });
    await r.click(r.qa("button").find((button) => button.textContent === "New Journey") ?? null);
    await r.click(r.q(".wg-btn--danger"));
    await r.flush();
    expect(r.qa("[data-sheet='welcome-back']")).toHaveLength(0);
    expect(recordGameEvent).not.toHaveBeenCalled();
    await r.unmount();
  });

  it("stops attribution when the player leaves Build", async () => {
    const r = await renderApp({ seed: returning(7200) });
    await r.click(r.q(".co-return button"));
    await goTab(r, "observe");
    await goTab(r, "build");
    await r.click(r.q("[data-buy=lens]"));
    expect(recordGameEvent).toHaveBeenCalledTimes(2);
    await r.unmount();
  });
});
