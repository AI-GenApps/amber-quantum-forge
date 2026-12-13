import {
  useHint as bumpHint,
  dailyDeal,
  dateFromUtcMs,
  dealId,
  defaultSave,
  klondikeOptions,
  parseSave,
  playMove,
  readSavedGame,
  type Session,
  startSession,
  totalStars,
  winnableDeal,
} from "@web-games/solitaire-core";
import { certifiedSolution } from "@web-games/solitaire-core/certified";
import { describe, expect, it } from "vitest";
import {
  abandonGame,
  applyWin,
  formatTime,
  sessionFromSaved,
  setSavedGame,
  shareText,
  toSavedGame,
} from "../src/game/engine";

const solvedSession = (hints = 0): Session => {
  const deal = winnableDeal(klondikeOptions(1), 0);
  if (!deal) throw new Error("no winnable deal");
  let session = startSession(deal);
  for (const m of certifiedSolution(deal) ?? []) {
    session = playMove(session, m) as Session;
  }
  for (let i = 0; i < hints; i++) session = bumpHint(session);
  return session;
};

describe("save and resume", () => {
  it("round-trips an in-progress game through the core save schema", () => {
    const deal = winnableDeal(klondikeOptions(3), 2);
    if (!deal) throw new Error("no deal");
    const solution = certifiedSolution(deal) ?? [];
    let session = startSession(deal);
    for (const m of solution.slice(0, 18)) session = playMove(session, m) as Session;
    session = { ...session, hints: 2, undos: 1 };

    const record = toSavedGame(session, 83.7, null);
    expect(record.seconds).toBe(83);
    const saved = setSavedGame(defaultSave(), "klondike", record);
    const reloaded = parseSave(JSON.parse(JSON.stringify(saved)));
    expect(reloaded?.games.klondike).toEqual(record);

    const resumed = sessionFromSaved(reloaded?.games.klondike ?? record);
    expect(resumed?.state).toEqual(session.state);
    expect(resumed?.log).toEqual(session.log);
    expect(resumed?.hints).toBe(2);
    expect(resumed?.undos).toBe(1);
    expect(readSavedGame(record, "klondike")?.moves).toBe(record.moves);
  });

  it("refuses a saved game whose move list does not replay", () => {
    const deal = winnableDeal(klondikeOptions(1), 0);
    if (!deal) throw new Error("no deal");
    const record = { ...toSavedGame(startSession(deal), 0, null), moves: "ZZZ" };
    expect(sessionFromSaved(record)).toBeNull();
  });

  it("counts an abandoned game as played and clears the save", () => {
    const deal = winnableDeal(klondikeOptions(1), 1);
    if (!deal) throw new Error("no deal");
    let session = startSession(deal);
    session = playMove(session, (certifiedSolution(deal) ?? [])[0] as never) as Session;
    const withGame = setSavedGame(defaultSave(), "klondike", toSavedGame(session, 12, null));
    const after = abandonGame(withGame, "klondike");
    expect(after.games.klondike).toBeNull();
    expect(after.stats["klondike-d1"]?.played).toBe(1);
    expect(after.stats["klondike-d1"]?.won).toBe(0);
    expect(abandonGame(defaultSave(), "klondike")).toEqual(defaultSave());
  });
});

describe("winning a deal", () => {
  const today = dateFromUtcMs(Date.UTC(2026, 11, 13));

  it("records stats, stars and clears the saved game", () => {
    const session = solvedSession();
    const before = setSavedGame(defaultSave(), "klondike", toSavedGame(session, 90, null));
    const { save, summary } = applyWin(before, { session, seconds: 90, dailyDate: null, today });
    expect(save.games.klondike).toBeNull();
    expect(summary.stars).toBe(3);
    expect(summary.starsAdded).toBe(3);
    expect(summary.firstWin).toBe(true);
    expect(totalStars(save.stars)).toBe(3);
    expect(save.stats["klondike-d1"]).toMatchObject({ played: 1, won: 1, bestSeconds: 90 });
    expect(save.stars[dealId(session.deal)]).toBe(3);
  });

  it("gives fewer stars for hints and nothing for a deal already won", () => {
    const first = applyWin(defaultSave(), {
      session: solvedSession(2),
      seconds: 50,
      dailyDate: null,
      today,
    });
    expect(first.summary.stars).toBe(2);
    const again = applyWin(first.save, {
      session: solvedSession(0),
      seconds: 40,
      dailyDate: null,
      today,
    });
    expect(again.summary.starsAdded).toBe(0);
    expect(again.summary.firstWin).toBe(false);
    expect(totalStars(again.save.stars)).toBe(2);
    expect(again.save.stats["klondike-d1"]?.won).toBe(2);
  });

  it("extends the daily streak on a daily win and not on an archive win", () => {
    const deal = dailyDeal("klondike", today);
    if (!deal) throw new Error("no daily deal");
    let session = startSession(deal.deal);
    for (const m of certifiedSolution(deal.deal) ?? []) session = playMove(session, m) as Session;
    const win = applyWin(defaultSave(), { session, seconds: 70, dailyDate: deal.date, today });
    expect(win.summary.daily?.kind).toBe("daily");
    expect(win.save.daily.streak.current).toBe(1);
    expect(win.save.daily.results[`${deal.date}|klondike`]?.stars).toBe(3);

    const yesterday = dailyDeal("klondike", dateFromUtcMs(Date.UTC(2026, 11, 12)));
    if (!yesterday) throw new Error("no archive deal");
    let archived = startSession(yesterday.deal);
    for (const m of certifiedSolution(yesterday.deal) ?? [])
      archived = playMove(archived, m) as Session;
    const old = applyWin(defaultSave(), {
      session: archived,
      seconds: 70,
      dailyDate: yesterday.date,
      today,
    });
    expect(old.summary.daily?.kind).toBe("archive");
    expect(old.save.daily.streak.current).toBe(0);
    expect(totalStars(old.save.stars)).toBe(3);
  });

  it("announces unlocks reached by the new stars exactly once", () => {
    const rich = {
      ...defaultSave(),
      stars: Object.fromEntries(
        Array.from({ length: 13 }, (_, i) => [`klondike-d1:${1000 + i}`, 1]),
      ),
    };
    const { save, summary } = applyWin(rich, {
      session: solvedSession(),
      seconds: 30,
      dailyDate: null,
      today,
    });
    expect(totalStars(save.stars)).toBe(16);
    expect(summary.unlocks.map((unlock) => unlock.id)).toContain("moth-wing");
    expect(summary.unlocks.map((unlock) => unlock.id)).toContain("plum-velvet");
    const next = applyWin(save, { session: solvedSession(), seconds: 30, dailyDate: null, today });
    expect(next.summary.unlocks).toEqual([]);
  });
});

describe("share and time text", () => {
  it("formats time and builds a spoiler-free share text", () => {
    expect(formatTime(0)).toBe("0:00");
    expect(formatTime(75)).toBe("1:15");
    expect(formatTime(3725)).toBe("1:02:05");
    const session = solvedSession();
    const { summary } = applyWin(defaultSave(), {
      session,
      seconds: 61,
      dailyDate: null,
      today: dateFromUtcMs(Date.UTC(2026, 11, 13)),
    });
    const text = shareText("Hearthfold", session.deal, summary, "Klondike");
    expect(text).toContain("Hearthfold - Klondike");
    expect(text).toContain("★★★");
    expect(text).toContain(`Deal ${session.deal.seed}`);
  });
});
