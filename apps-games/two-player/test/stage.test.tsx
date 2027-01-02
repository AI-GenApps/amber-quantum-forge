import { pairGames, tables } from "@repo/duo-protocol/games";
import { manifest } from "@repo/duo-protocol/party";
import { createRng } from "@web-games/kit";
import { CATALOG } from "@web-games/two-player-shared/catalog";
import { render } from "preact";
import { expect, it } from "vitest";
import { GameHint, GameScore, OnlineHud, TurnPrompt } from "../../two-player-shared/src/layout/Hud";
import { stageInfo } from "../../two-player-shared/src/online/stage";

it("matches the actor in both seat views for the locally playable room catalog", async () => {
  const slugs = [...pairGames, ...tables, manifest.game];
  expect(new Set(slugs).size).toBe(108);
  let scored = 0;
  for (const slug of slugs) {
    const entry = CATALOG.find((g) => g.slug === slug);
    if (!entry) throw Error(slug);
    const {
      game: { core },
    } = await entry.load();
    const state = core.init({
      firstSeat: "p2",
      seed: 1,
      rng: createRng(1),
      mode: "friend",
      level: null,
      options: {},
    });
    const actor = core.actor(state);
    const expected = actor === "both" ? null : actor;
    expect(stageInfo(slug, null).scores, slug).toBeNull();
    for (const seat of ["p1", "p2"] as const) {
      const info = stageInfo(slug, core.view(state, seat));
      expect(info.turn, slug).toBe(expected);
      if (info.scores) scored++;
    }
  }
  expect(scored).toBe(38 * 2);
});
it("orders seat-relative points and ignores generic wins and embedded totals", () => {
  expect(stageInfo("brick-rally", { you: "p2", points: { own: 1, rival: 3 } }).scores).toEqual({
    p1: 3,
    p2: 1,
  });
  expect(
    stageInfo("star-catcher", { you: "p2", own: { stars: 5 }, rival: { stars: 2 } }).scores,
  ).toEqual({ p1: 2, p2: 5 });
  expect(stageInfo("chess", { scores: { p1: 0, p2: 0 } }).scores).toBeNull();
  expect(stageInfo("mini-golf", { score: { p1: 3, p2: 4 } }).scores).toBeNull();
});
it("keeps check, forced boards, counters and instructions while removing bar duplicates", () => {
  const el = document.createElement("div");
  const hud = (
    <>
      <TurnPrompt>Check! Your move</TurnPrompt>
      <TurnPrompt>
        <span>Your turn, left board</span>
        <span>3 pieces</span>
      </TurnPrompt>
      <TurnPrompt>Blue's turn</TurnPrompt>
      <TurnPrompt>Stop the angle</TurnPrompt>
      <GameScore label="Points" value={5} />
    </>
  );
  render(hud, el);
  expect(el.textContent).toContain("Blue's turn");
  expect(el.textContent).toContain("Points");
  render(
    <OnlineHud.Provider value={{ turn: "p1", scores: { p1: 5, p2: 1 } }}>{hud}</OnlineHud.Provider>,
    el,
  );
  expect(el.textContent).toBe("Check!left board3 piecesStop the angle");
  render(
    <OnlineHud.Provider value={{ turn: "p2", scores: null }}>
      <GameScore label="Time" value="12s" />
    </OnlineHud.Provider>,
    el,
  );
  expect(el.textContent).toBe("Time12s");
});

it.each([
  "River is aiming",
  "River is throwing",
  "River's shot",
  "Sun is rolling",
  "Your shot",
  "Your turn",
])("hides %s only when the room bar identifies the turn", (text) => {
  const el = document.createElement("div");
  const prompts = (
    <>
      <GameHint>{text}</GameHint>
      <TurnPrompt>{text}</TurnPrompt>
      <GameHint>Ball in flight</GameHint>
    </>
  );
  render(prompts, el);
  expect(el.textContent).toContain(text);
  render(
    <OnlineHud.Provider value={{ turn: null, scores: null }}>{prompts}</OnlineHud.Provider>,
    el,
  );
  expect(el.textContent).toContain(text);
  render(
    <OnlineHud.Provider value={{ turn: "p1", scores: null }}>{prompts}</OnlineHud.Provider>,
    el,
  );
  expect(el.textContent).toBe("Ball in flight");
  render(null, el);
});

it.each([
  "You win!",
  "Robin wins",
  "Draw",
  "A draw",
])("keeps %s until the result sheet takes over", (text) => {
  const el = document.createElement("div");
  const prompts = (
    <>
      <GameHint>{text}</GameHint>
      <TurnPrompt>{text}</TurnPrompt>
      <GameHint>Direct hit!</GameHint>
    </>
  );
  render(
    <OnlineHud.Provider value={{ turn: null, scores: null }}>{prompts}</OnlineHud.Provider>,
    el,
  );
  expect(el.textContent).toContain(text);
  render(
    <OnlineHud.Provider value={{ turn: null, scores: null, finished: true }}>
      {prompts}
    </OnlineHud.Provider>,
    el,
  );
  expect(el.textContent).toBe("Direct hit!");
  render(null, el);
});
