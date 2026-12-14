import { recordGameEvent } from "@web-games/kit";
import { CASES, PEOPLE_BY_ID } from "@web-games/lost-parcel-desk-core";
import { afterEach, expect, it, vi } from "vitest";
import { thankYou } from "../src/lib/letters";
import { solveActive } from "./fixtures/game";
import { mountApp, progress, q, type Rig, tap, text } from "./helpers";

vi.mock("@web-games/kit", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@web-games/kit")>()),
  recordGameEvent: vi.fn(),
}));

let rig: Rig;
afterEach(() => {
  rig.unmount();
  vi.clearAllMocks();
});

it.each(CASES)("pairs $title with the matching portrait and a unique note", async (item) => {
  rig = await mountApp({ route: ["reveal", { caseId: item.id }], profile: progress([item.id]) });
  const owner = PEOPLE_BY_ID[item.ownerId];
  const portrait = q(rig.container, "[data-expression]");
  expect(portrait.getAttribute("data-expression")).toBe(owner?.portraitSlot);
  expect(portrait.getAttribute("aria-label")).toContain(owner?.name);
  expect(portrait.querySelector(".lp-smile")).toBeNull();
  const note = thankYou(item.id);
  expect(text(q(rig.container, ".lp-letter"))).toContain(note);
  expect(CASES.filter((other) => thankYou(other.id) === note)).toHaveLength(1);
  expect(note).not.toBe(thankYou());
  expect(recordGameEvent).not.toHaveBeenCalled();
});

it("uses the fallback when the portrait is unavailable", async () => {
  rig = await mountApp({ route: ["reveal", { caseId: "01" }], artManifest: [] });
  expect(
    q(rig.container, ".lp-recipient [data-art='fallback']").getAttribute("aria-label"),
  ).toContain("Odalie Fenn");
});

it("counts a new reveal once and only counts the next case after opening it", async () => {
  rig = await mountApp({ reducedMotion: false });
  const { game, router, outcome } = rig.app;
  await game.startCase("01");
  const result = await solveActive(game);
  if (!result.ok) throw new Error(result.reason);
  outcome.last = result;
  router.push("reveal", { caseId: "01" });
  await rig.flush();
  expect(recordGameEvent).toHaveBeenCalledWith("recipient_reveal_shown", {
    mode: "campaign",
    stamps: 3,
    next_available: 1,
    chapter_end: 0,
  });
  expect(q(rig.container, ".lp-smile")).toBeTruthy();
  await game.markFlag("re-render");
  await rig.flush();
  expect(q(rig.container, "[data-testid='typewriter']").getAttribute("data-complete")).toBe(
    "false",
  );
  await tap(rig, "Next case");
  expect(recordGameEvent).toHaveBeenCalledTimes(1);
  await tap(rig, "Open parcel");
  expect(router.current.name).toBe("table");
  expect(recordGameEvent).toHaveBeenLastCalledWith("next_case_started", {
    mode: "campaign",
    chapter_end: 0,
    stamps: 3,
  });
  expect(recordGameEvent).toHaveBeenCalledTimes(2);
});

it("keeps daily notes independent of the authored clues", async () => {
  rig = await mountApp();
  const { game, router, outcome } = rig.app;
  await game.startDaily();
  const result = await solveActive(game);
  if (!result.ok) throw new Error(result.reason);
  outcome.last = result;
  router.push("reveal", { daily: true });
  await rig.flush();
  expect(text(q(rig.container, ".lp-letter"))).toContain(thankYou());
  expect(recordGameEvent).toHaveBeenCalledWith("recipient_reveal_shown", {
    mode: "daily",
    stamps: 3,
    next_available: 0,
    chapter_end: 0,
  });
});

it("waits for the chapter sheet to close before recording a reveal", async () => {
  rig = await mountApp({ profile: progress(["01", "02", "03"]) });
  const { game, router, outcome } = rig.app;
  await game.startCase("04");
  const result = await solveActive(game);
  if (!result.ok) throw new Error(result.reason);
  outcome.last = result;
  router.push("reveal", { caseId: "04" });
  await rig.flush();
  expect(recordGameEvent).not.toHaveBeenCalled();
  await tap(rig, "Carry on");
  expect(recordGameEvent).toHaveBeenCalledExactlyOnceWith("recipient_reveal_shown", {
    mode: "campaign",
    stamps: 3,
    next_available: 1,
    chapter_end: 1,
  });
});
