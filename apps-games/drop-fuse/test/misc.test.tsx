import { applyMove, newGame } from "@web-games/drop-fuse-core";
import { render } from "preact";
import { act } from "preact/test-utils";
import { describe, expect, it, vi } from "vitest";
import { createAnnouncer } from "../src/a11y/announcer";
import { columnLabel, spokenMove, tierLabel, tileLabel } from "../src/a11y/labels";
import { AppContext } from "../src/app/env";
import { slotUrl, tileSlot } from "../src/art/slots";
import { fetchSynth, SOUNDS, soundUrl } from "../src/audio/sounds";
import { SAMPLE_RATE, render as synth, toWav } from "../src/audio/synth";
import { glyphPath, spikesOf, TIER_NAMES, tierName } from "../src/board/tiers";
import { GAME_TITLE } from "../src/brand";
import { createFeedback, FEEDBACK_EVENTS, fuseRate, HAPTIC_PLAN } from "../src/feedback/feedback";
import { GameSheets, type SheetsProps } from "../src/game/GameSheets";
import { previewDrop, previewHint } from "../src/game/preview";
import { shareText } from "../src/game/share";
import { byText, click, createTestEnv } from "./helpers/env";
import { columns } from "./helpers/play";

describe("tiers", () => {
  it("names twelve tiers from spark to supernova", () => {
    expect(TIER_NAMES).toHaveLength(12);
    expect(tierName(1)).toBe("Spark");
    expect(tierName(10)).toBe("Star");
    expect(tierName(12)).toBe("Supernova");
    expect(new Set(TIER_NAMES).size).toBe(12);
  });

  it("draws a distinct star for tiers 1 to 10", () => {
    const paths = new Set(Array.from({ length: 12 }, (_, i) => glyphPath(i + 1)));
    // Tiers 10 to 12 share the 12-spike star; 11 and 12 add rings and the number tells them apart.
    expect(paths.size).toBe(10);
    expect(spikesOf(1)).toBe(3);
    expect(spikesOf(12)).toBe(12);
  });
});

describe("spoken text", () => {
  it("labels tiles, columns and moves", () => {
    expect(tierLabel(2)).toBe("Ember, tier 2");
    expect(tileLabel(1, 0, 2)).toBe("Spark, tier 1, column 1, row 3");
    expect(columnLabel(2, 3, 1, "Lands on row 4")).toBe(
      "Column 3. 3 of 7 filled. Drop Spark here. Lands on row 4",
    );
    const state = newGame(2);
    const step = applyMove(state, 1);
    expect(spokenMove(step.events, step.state.score)).toMatch(
      /^Dropped \w+ in column 2\. Score 1\.$/,
    );
  });

  it("speaks fuses, chains and the end of the game", () => {
    let state = newGame(9);
    let said = "";
    for (const move of columns(9, 200)) {
      if (state.over) break;
      const step = applyMove(state, move);
      const text = spokenMove(step.events, step.state.score);
      if (step.events.some((e) => e.type === "chain")) said ||= text;
      if (step.events.some((e) => e.type === "gameOver")) {
        expect(text).toContain("Game over. Final score");
        expect(text).not.toContain("Score ");
      }
      state = step.state;
    }
    expect(said).toMatch(/fused into .*Chain of \d+/);
  });

  it("repeats an identical sentence as a new value for the live region", () => {
    const announcer = createAnnouncer();
    announcer.say("Score 5.");
    const first = announcer.message.get();
    announcer.say("Score 5.");
    expect(announcer.message.get()).not.toBe(first);
    announcer.clear();
    expect(announcer.message.get()).toBe("");
  });
});

describe("drop preview", () => {
  it("uses the real rules: it names a fuse, a plain landing and an overflow", () => {
    const base = newGame(1);
    const fuse = { ...base, cols: [[3], [], [], [], []], queue: [3, 1, 1] };
    expect(previewDrop(fuse, 0)).toMatchObject({ fusesInto: 4, overflows: false, row: 1 });
    expect(previewHint(previewDrop(fuse, 0))).toBe("Fuses into Flame");
    expect(previewHint(previewDrop(fuse, 2))).toBe("Lands on row 1");
    const full = { ...base, cols: [[1, 2, 1, 2, 1, 2, 1], [], [], [], []], queue: [3, 1, 1] };
    expect(previewDrop(full, 0).overflows).toBe(true);
    expect(previewHint(previewDrop(full, 0))).toContain("Overflow");
  });
});

describe("feedback", () => {
  it("plays a sound and a haptic for every event and never throws", () => {
    const plays: string[] = [];
    const buzz: string[] = [];
    const feedback = createFeedback({
      audio: {
        play: (id) => {
          plays.push(id);
          return true;
        },
      },
      haptics: { impact: (s) => void buzz.push(s ?? "light"), notify: (k) => void buzz.push(k) },
    });
    for (const event of FEEDBACK_EVENTS) feedback.emit(event);
    expect(plays).toEqual([...FEEDBACK_EVENTS]);
    expect(buzz).toContain("medium");
    expect(buzz).toContain("error");
    expect(HAPTIC_PLAN.fuse).toEqual({ impact: "medium" });
  });

  it("raises the fuse pitch with the tier and the chain link", () => {
    expect(fuseRate(2, 1)).toBeLessThan(fuseRate(8, 1));
    expect(fuseRate(2, 1)).toBeLessThan(fuseRate(2, 3));
    expect(fuseRate(12, 9)).toBeLessThanOrEqual(2);
  });
});

describe("synthesised sound", () => {
  it("renders every effect into a valid 16-bit mono WAV, offline", async () => {
    for (const event of FEEDBACK_EVENTS) {
      const bytes = new Uint8Array(await fetchSynth(soundUrl(event)));
      const text = (from: number, to: number) => String.fromCharCode(...bytes.slice(from, to));
      expect(text(0, 4)).toBe("RIFF");
      expect(text(8, 12)).toBe("WAVE");
      const view = new DataView(bytes.buffer);
      expect(view.getUint32(24, true)).toBe(SAMPLE_RATE);
      expect(view.getUint32(40, true)).toBe(bytes.length - 44);
      expect(bytes.length - 44).toBe(Math.ceil(SOUNDS[event].seconds * SAMPLE_RATE) * 2);
      const pcm = new Int16Array(bytes.buffer, 44, (bytes.length - 44) / 2);
      expect(pcm.some((sample) => Math.abs(sample) > 500)).toBe(true);
    }
  });

  it("rejects an unknown sound and clips loud mixes", async () => {
    await expect(fetchSynth("synth:nope")).rejects.toThrow();
    const loud = synth([{ hz: 100, at: 0, length: 0.01, gain: 9 }], 0.01);
    expect(Math.max(...loud)).toBeLessThanOrEqual(32_000);
    expect(toWav(loud).length).toBe(44 + loud.length * 2);
  });
});

describe("art slots", () => {
  it("falls back to code-drawn tiles while no art file exists", () => {
    expect(slotUrl(tileSlot(3))).toBeUndefined();
    const files = new Map([["tile-3.webp", "/tile-3.png"]]);
    expect(slotUrl(tileSlot(3), files)).toBe("/tile-3.png");
    expect(slotUrl(tileSlot(4), files)).toBeUndefined();
  });
});

describe("share text", () => {
  it("is built from the brand name and the result", () => {
    const base = { seed: 1, moves: [0, 1], score: 120, highest: 5, bestChain: 3, won: false };
    expect(shareText({ ...base, mode: "classic", date: null })).toBe(
      `${GAME_TITLE}: 120 points, reached Blaze (tier 5), best chain 3.`,
    );
    expect(shareText({ ...base, mode: "daily", date: "2026-12-13" })).toBe(
      `${GAME_TITLE} daily 2026-12-13: 120 points, reached Blaze (tier 5), best chain 3.`,
    );
  });
});

describe("win sheet", () => {
  it("offers to keep playing or finish", async () => {
    const test = createTestEnv();
    const calls: string[] = [];
    const props: SheetsProps = {
      mode: "classic",
      sheet: "win",
      result: null,
      onClose: () => void calls.push("close"),
      onAgain: () => void calls.push("again"),
      onHome: () => void calls.push("home"),
      onGiveUp: () => void calls.push("finish"),
      onOpen: () => undefined,
      onHowTo: () => undefined,
      onSettings: () => undefined,
    };
    const container = document.createElement("div");
    document.body.appendChild(container);
    await act(async () => {
      render(
        <AppContext.Provider value={test.env}>
          <GameSheets {...props} />
        </AppContext.Provider>,
        container,
      );
    });
    expect(container.textContent).toContain("You reached Star");
    await click(byText(container, "button", "Keep playing"));
    await click(byText(container, "button", "Finish game"));
    expect(calls).toEqual(["close", "finish"]);
    render(null, container);
    container.remove();
    expect(vi.isMockFunction(test.env.audio.syncSettings)).toBe(true);
  });
});
