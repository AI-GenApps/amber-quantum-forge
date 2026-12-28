import {
  addBox,
  addCircle,
  addSegment,
  createWorld,
  stepWorld,
} from "@web-games/two-player-core/kits/physics";
import { describe, expect, it } from "vitest";
import { PALETTE } from "../../../theme";

const { createRng } = await import("@web-games/kit");

import { capturePositions, type DrawContext, defaultStyle, drawWorld } from "../index";

interface Recorder extends DrawContext {
  calls: string[];
  fills: string[];
}

/** Records drawing calls instead of painting; happy-dom has no canvas 2d context. */
const recorder = (): Recorder => {
  const calls: string[] = [];
  const fills: string[] = [];
  const rec =
    (name: string) =>
    (...args: unknown[]) => {
      calls.push(
        `${name}(${args.map((a) => (typeof a === "number" ? Math.round(a * 100) / 100 : a)).join(",")})`,
      );
    };
  const ctx: Recorder = {
    calls,
    fills,
    fillStyle: "",
    strokeStyle: "",
    lineWidth: 0,
    lineCap: "butt",
    globalAlpha: 1,
    save: rec("save"),
    restore: rec("restore"),
    setTransform: rec("setTransform"),
    clearRect: rec("clearRect"),
    fillRect: rec("fillRect"),
    rect: rec("rect"),
    beginPath: rec("beginPath"),
    arc: rec("arc"),
    moveTo: rec("moveTo"),
    lineTo: rec("lineTo"),
    fill: () => {
      fills.push(String(ctx.fillStyle));
      calls.push("fill()");
    },
    stroke: rec("stroke"),
    setLineDash: rec("setLineDash"),
  };
  return ctx;
};

const viewport = { scale: 2, pixelWidth: 600, pixelHeight: 1000 };

describe("drawWorld", () => {
  it("clears, applies the viewport scale and draws each shape kind", () => {
    const world = createWorld({ seed: 1, rng: createRng(1) });
    addSegment(world, 0, 0, 100, 0, { label: "wall-top" });
    addBox(world, "static", 10, 5, { x: 50, y: 50 });
    addCircle(world, "dynamic", 8, { x: 20, y: 30, label: "ball" });
    const ctx = recorder();
    drawWorld(ctx, world, { viewport, background: PALETTE.ink });
    expect(ctx.calls[0]).toBe("setTransform(1,0,0,1,0,0)");
    expect(ctx.calls[1]).toBe("clearRect(0,0,600,1000)");
    expect(ctx.calls).toContain("fillRect(0,0,600,1000)");
    expect(ctx.calls).toContain("setTransform(2,0,0,2,0,0)");
    expect(ctx.calls).toContain("moveTo(0,0)");
    expect(ctx.calls).toContain("lineTo(100,0)");
    expect(ctx.calls).toContain("rect(40,45,20,10)");
    expect(ctx.calls).toContain("arc(20,30,8,0,6.28)");
    expect(ctx.calls.at(-1)).toBe("restore()");
    expect(ctx.fills).toContain(PALETTE.butter);
  });

  it("styles seats, sensors and obstacles by role", () => {
    const world = createWorld({ seed: 1, rng: createRng(1) });
    const p1 = addCircle(world, "kinematic", 5, { label: "paddle-p1" });
    const p2 = addCircle(world, "kinematic", 5, { label: "paddle-p2" });
    const zone = addBox(world, "static", 5, 5, { sensor: true });
    const rock = addBox(world, "static", 5, 5);
    expect(defaultStyle(p1).fill).toBe(PALETTE.coral);
    expect(defaultStyle(p2).fill).toBe(PALETTE.teal);
    expect(defaultStyle(zone).zone).toBe(true);
    expect(defaultStyle(rock).fill).toBe(PALETTE.inkRaised);
    const ctx = recorder();
    drawWorld(ctx, world, { viewport });
    expect(ctx.calls).toContain("setLineDash(6,6)");
    expect(ctx.calls).not.toContain("fillRect(0,0,600,1000)");
  });

  it("accepts a custom style resolver", () => {
    const world = createWorld({ seed: 1, rng: createRng(1) });
    addCircle(world, "dynamic", 4);
    const ctx = recorder();
    drawWorld(ctx, world, {
      viewport,
      style: () => ({ fill: "#123456", stroke: "#654321", lineWidth: 1, zone: false }),
    });
    expect(ctx.fills[0]).toBe("#123456");
  });

  it("interpolates moving bodies between steps but keeps static ones fixed", () => {
    const world = createWorld({ seed: 1, rng: createRng(1) });
    addSegment(world, 0, 500, 10, 500);
    const ball = addCircle(world, "dynamic", 2, { x: 0, y: 0, vx: 60 });
    const previous = capturePositions(world);
    stepWorld(world);
    expect(ball.x).toBeCloseTo(1);
    const half = recorder();
    drawWorld(half, world, { viewport, previous, alpha: 0.5 });
    expect(half.calls).toContain("arc(0.5,0,2,0,6.28)");
    expect(half.calls).toContain("moveTo(0,500)");
    const over = recorder();
    drawWorld(over, world, { viewport, previous, alpha: 5 });
    expect(over.calls).toContain("arc(1,0,2,0,6.28)");
    const under = recorder();
    drawWorld(under, world, { viewport, previous, alpha: -1 });
    expect(under.calls).toContain("arc(0,0,2,0,6.28)");
  });
});
