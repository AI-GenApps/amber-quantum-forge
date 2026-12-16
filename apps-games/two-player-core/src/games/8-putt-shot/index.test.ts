import { describe, expect, it } from "vitest";
import defaultCore, { core, meta, PUTT_SHOT_CONFIG, puttShotCore } from "./index";

describe("putt shot: module", () => {
  it("exports its metadata and its core", () => {
    expect(meta).toEqual({
      id: 8,
      slug: "putt-shot",
      name: "Putt Shot",
      arch: "AS",
      minTouchPoints: 1,
      hasBot: true,
    });
    expect(core).toBe(puttShotCore);
    expect(defaultCore).toBe(puttShotCore);
    expect(core.id).toBe(`${meta.id}-${meta.slug}`);
    expect(core.bot !== undefined).toBe(meta.hasBot);
  });

  it("is the side-on, pull, strokes configuration with 3 tries a hole", () => {
    expect(PUTT_SHOT_CONFIG).toMatchObject({
      plane: "side",
      input: "pull",
      scoring: "strokes",
      matchHoles: 5,
      suddenDeath: 2,
      maxTries: 3,
      missStrokes: 4,
    });
    expect(PUTT_SHOT_CONFIG.physics).toMatchObject({
      maxSpeed: 80,
      gravity: 50,
      restitution: 0.45,
      friction: 14,
      restSpeed: 2,
      cupReach: 2.6,
      cupSpeed: 40,
    });
  });
});
