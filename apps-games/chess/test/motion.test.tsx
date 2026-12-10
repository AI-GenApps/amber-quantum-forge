import { createMotion } from "@web-games/kit";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { celebrate, fadeCaptured, flourish, pulseCheck, slidePiece } from "../src/motion/presets";
import {
  CAPTURE_FADE_MS,
  CHECK_PULSE_MS,
  FLOURISH_MS,
  SLIDE_MAX_MS,
  SLIDE_MIN_MS,
  scaledMs,
  slideMs,
} from "../src/motion/timings";
import { capturedSquare } from "../src/motion/useBoardMotion";
import { tapMove } from "./helpers/board";
import { createTestEnv, flush, type Mounted, mountApp, removeAnimate } from "./helpers/env";
import { gameFrom, resumeRoute, withGame } from "./helpers/games";

interface Call {
  readonly keyframes: Keyframe[];
  readonly options: KeyframeAnimationOptions;
}

const record = (): { calls: Call[]; install: () => void } => {
  const calls: Call[] = [];
  const install = (): void => {
    Object.defineProperty(Element.prototype, "animate", {
      configurable: true,
      writable: true,
      value: vi.fn((keyframes: Keyframe[], options: KeyframeAnimationOptions) => {
        calls.push({ keyframes, options });
        return { finished: Promise.resolve(), cancel: () => undefined };
      }),
    });
  };
  return { calls, install };
};

let mounted: Mounted | null = null;
afterEach(() => {
  mounted?.unmount();
  mounted = null;
  removeAnimate();
  document.body.replaceChildren();
});

describe("motion durations", () => {
  it("slides between 120 and 220 milliseconds, growing with distance", () => {
    expect(slideMs(1, false)).toBe(SLIDE_MIN_MS);
    expect(slideMs(7, false)).toBe(SLIDE_MAX_MS);
    let last = 0;
    for (let squares = 1; squares <= 7; squares += 1) {
      const ms = slideMs(squares, false);
      expect(ms).toBeGreaterThanOrEqual(120);
      expect(ms).toBeLessThanOrEqual(220);
      expect(ms).toBeGreaterThanOrEqual(last);
      last = ms;
    }
    expect(slideMs(0, false)).toBe(SLIDE_MIN_MS);
    expect(slideMs(40, false)).toBe(SLIDE_MAX_MS);
  });

  it("collapses every duration to zero when motion is reduced", () => {
    for (let squares = 0; squares <= 9; squares += 1) expect(slideMs(squares, true)).toBe(0);
    for (const ms of [CAPTURE_FADE_MS, CHECK_PULSE_MS, FLOURISH_MS]) {
      expect(scaledMs(ms, true)).toBe(0);
      expect(scaledMs(ms, false)).toBe(ms);
    }
  });
});

describe("motion presets", () => {
  let recorder: ReturnType<typeof record>;
  beforeEach(() => {
    recorder = record();
    recorder.install();
  });

  const element = (): HTMLElement => document.createElement("div");

  it("runs every preset with its planned duration when motion is on", async () => {
    const motion = createMotion(false);
    await slidePiece(motion, element(), { x: 0, y: 0 }, { x: 300, y: 0 }, 3);
    await fadeCaptured(motion, element());
    await pulseCheck(motion, element());
    await flourish(motion, element());
    await celebrate(motion, [element(), element()]);
    const durations = recorder.calls.map((call) => call.options.duration);
    expect(durations.slice(0, 4)).toEqual([
      slideMs(3, false),
      CAPTURE_FADE_MS,
      CHECK_PULSE_MS,
      FLOURISH_MS,
    ]);
    expect(durations.length).toBe(6);
    expect(recorder.calls[5]?.options.delay).toBeGreaterThan(0);
    expect(durations[0]).toBeGreaterThanOrEqual(120);
    expect(durations[0]).toBeLessThanOrEqual(220);
  });

  it("runs nothing at all when motion is reduced", async () => {
    const motion = createMotion(true);
    const target = element();
    await slidePiece(motion, target, { x: 0, y: 0 }, { x: 300, y: 0 }, 3);
    await fadeCaptured(motion, target);
    await pulseCheck(motion, target);
    await flourish(motion, target);
    await celebrate(motion, [target]);
    expect(recorder.calls).toEqual([]);
    expect(target.style.getPropertyValue("transform")).toBe("translate(0px, 0px)");
    expect(target.style.getPropertyValue("opacity")).toBe("0");
  });

  it("follows the setting live", async () => {
    let reduced = false;
    const motion = createMotion(() => reduced);
    await flourish(motion, element());
    reduced = true;
    await flourish(motion, element());
    expect(recorder.calls.length).toBe(1);
  });
});

describe("captured square", () => {
  it("finds a normal capture and an en passant capture", () => {
    const board = new Uint8Array(64);
    board[28] = 1;
    board[35] = 9;
    expect(capturedSquare(board, 28, 35)).toBe(35);
    const ep = new Uint8Array(64);
    ep[36] = 1;
    ep[35] = 9;
    expect(capturedSquare(ep, 36, 43)).toBe(35);
    expect(capturedSquare(new Uint8Array(64), 8, 16)).toBeNull();
  });
});

describe("board motion", () => {
  const FEN_CAPTURE = "4k3/8/8/3p4/4P3/8/8/4K3 w - - 0 1";
  const FEN_CHECK = "4k3/8/8/8/8/8/8/R3K3 w - - 0 1";

  const play = async (fen: string, reduced: boolean, from: string, to: string) => {
    const recorder = record();
    const game = gameFrom(fen);
    const test = await createTestEnv({
      save: (base) => ({
        ...withGame(game)(base),
        settings: { ...base.settings, reducedMotion: reduced },
      }),
      route: resumeRoute(game),
    });
    recorder.install();
    mounted = await mountApp(test.env);
    recorder.calls.length = 0;
    await tapMove(mounted.container, from, to);
    await flush(8);
    return { calls: recorder.calls, root: mounted.container };
  };

  it("slides the piece and fades the captured one", async () => {
    const { calls, root } = await play(FEN_CAPTURE, false, "e4", "d5");
    const opacity = calls.filter((call) => call.keyframes.some((frame) => "opacity" in frame));
    const slides = calls.filter((call) => call.keyframes.some((frame) => "transform" in frame));
    expect(slides.length).toBeGreaterThan(0);
    expect(opacity.some((call) => call.options.duration === CAPTURE_FADE_MS)).toBe(true);
    expect(root.querySelector("[data-ghost-square]")).toBeNull();
  });

  it("pulses the check ring and never fades or pulses with reduced motion", async () => {
    const live = await play(FEN_CHECK, false, "a1", "a8");
    expect(live.calls.some((call) => call.options.duration === CHECK_PULSE_MS)).toBe(true);
    mounted?.unmount();
    mounted = null;
    const quiet = await play(FEN_CHECK, true, "a1", "a8");
    expect(quiet.calls).toEqual([]);
    expect(quiet.root.querySelector("[data-ghost-square]")).toBeNull();
  });
});
