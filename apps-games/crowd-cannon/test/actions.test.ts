import { buildingCost, emptySave, trackCost } from "@web-games/crowd-cannon-core";
import { describe, expect, it } from "vitest";
import {
  attemptOn,
  beginDaily,
  buildBuilding,
  chooseChampion,
  dailyState,
  finishDaily,
  markOnboarded,
  nextLevelOf,
  recruitChampion,
  setSetting,
  settingsOf,
  upgradeTrack,
  winLevel,
} from "../src/save/actions";
import { defaultProfile, type Profile } from "../src/save/profile";

const rich = (coins = 5000, gems = 100): Profile => {
  const base = defaultProfile();
  return { ...base, progress: { ...base.progress, coins, gems } };
};

const cleared = (profile: Profile, count: number): Profile => {
  let next = profile;
  for (let level = 1; level <= count; level += 1) next = winLevel(next, level, 3, 3000).profile;
  return next;
};

describe("shop", () => {
  it("buys the next level of a track with coins", () => {
    const profile = rich();
    const out = upgradeTrack(profile, "crowd");
    if (!out.ok) throw new Error(out.error);
    expect(out.profile.progress.tracks.crowd).toBe(1);
    expect(out.profile.progress.coins).toBe(profile.progress.coins - trackCost("crowd", 0));
  });

  it("refuses when the coins are short and leaves the profile alone", () => {
    const out = upgradeTrack(rich(0), "crowd");
    expect(out.ok).toBe(false);
  });

  it("raises the price with every level", () => {
    expect(trackCost("crowd", 3)).toBeGreaterThan(trackCost("crowd", 0));
  });
});

describe("base building", () => {
  it("builds a building for coins and refuses a second time at the same level cost", () => {
    const profile = cleared(rich(), 10);
    const out = buildBuilding(profile, "forge");
    if (!out.ok) throw new Error(out.error);
    expect(out.profile.progress.buildings.forge).toBe(1);
    expect(out.profile.progress.coins).toBe(profile.progress.coins - buildingCost("forge", 1));
    expect(
      buildBuilding({ ...profile, progress: { ...profile.progress, coins: 0 } }, "forge").ok,
    ).toBe(false);
    // A building that needs more levels cleared is locked.
    expect(buildBuilding(rich(), "forge").ok).toBe(false);
  });
});

describe("champions", () => {
  it("recruits and equips a champion", () => {
    const out = recruitChampion(cleared(rich(), 10), 1);
    if (!out.ok) throw new Error(out.error);
    const equipped = chooseChampion(out.profile, 1);
    if (!equipped.ok) throw new Error(equipped.error);
    expect(equipped.profile.progress.equippedChampion).toBe(1);
    expect(chooseChampion(cleared(rich(), 10), 2).ok).toBe(false);
  });
});

describe("campaign", () => {
  it("a win records stars, best score and pays coins; the next level opens", () => {
    const profile = defaultProfile();
    expect(nextLevelOf(profile.progress)).toBe(1);
    const reward = winLevel(profile, 1, 2, 3100);
    expect(reward.profile.progress.stars[0]).toBe(2);
    expect(reward.coins).toBeGreaterThan(0);
    expect(nextLevelOf(reward.profile.progress)).toBe(2);
    // Replaying with fewer stars never lowers the record.
    const again = winLevel(reward.profile, 1, 1, 100);
    expect(again.profile.progress.stars[0]).toBe(2);
  });
});

describe("daily challenge", () => {
  const today = "2026-12-16";

  it("is locked until level 5 is cleared, then open once a day", () => {
    expect(dailyState(defaultProfile(), today)).toBe("locked");
    const open = cleared(defaultProfile(), 5);
    expect(dailyState(open, today)).toBe("ready");
    const started = beginDaily(open, today);
    expect(dailyState(started, today)).toBe("playing");
    expect(attemptOn(started, "2026-12-17")).toBeNull();
    expect(dailyState(started, "2026-12-17")).toBe("ready");
  });

  it("a won scored run pays once; a lost one pays nothing; both close the try", () => {
    const open = beginDaily(cleared(defaultProfile(), 5), today);
    const lost = finishDaily(open, today, { won: false, score: 0, stars: 0, moves: "" });
    expect(lost.coins).toBe(0);
    expect(dailyState(lost.profile, today)).toBe("done");
    const won = finishDaily(open, today, { won: true, score: 4000, stars: 2, moves: "xyz" });
    expect(won.coins).toBeGreaterThan(0);
    expect(won.profile.daily?.moves).toBe("xyz");
    expect(dailyState(won.profile, today)).toBe("done");
  });
});

describe("settings", () => {
  it("keeps core settings in the save and the interface ones in the prefs", () => {
    let profile = defaultProfile();
    profile = setSetting(profile, "sound", false);
    profile = setSetting(profile, "highContrast", true);
    profile = setSetting(profile, "leftHanded", true);
    profile = setSetting(profile, "reducedMotion", true);
    expect(profile.progress.settings.sound).toBe(false);
    expect(profile.prefs.highContrast).toBe(true);
    expect(settingsOf(profile)).toMatchObject({
      sound: false,
      highContrast: true,
      leftHanded: true,
      reducedMotion: true,
    });
    expect(emptySave().settings.sound).toBe(true);
  });

  it("remembers the onboarding", () => {
    expect(markOnboarded(defaultProfile()).prefs.onboarded).toBe(true);
  });
});
