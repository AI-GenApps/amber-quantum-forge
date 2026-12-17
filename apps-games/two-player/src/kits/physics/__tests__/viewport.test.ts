import { describe, expect, it } from "vitest";
import { clientToWorld, fitCanvas, type SizedCanvas } from "../viewport";

const fakeCanvas = (): SizedCanvas => ({ width: 0, height: 0, style: { width: "", height: "" } });

describe("fitCanvas", () => {
  it("sizes the backing store by the device pixel ratio and keeps the aspect ratio", () => {
    const canvas = fakeCanvas();
    const view = fitCanvas(canvas, { width: 300, height: 500 }, 360, 2);
    expect(canvas.style).toEqual({ width: "360px", height: "600px" });
    expect([canvas.width, canvas.height]).toEqual([720, 1200]);
    expect(view).toEqual({ scale: 2.4, pixelWidth: 720, pixelHeight: 1200 });
  });

  it("never goes below one device pixel per css pixel", () => {
    const canvas = fakeCanvas();
    expect(fitCanvas(canvas, { width: 100, height: 100 }, 200, 0.5).pixelWidth).toBe(200);
  });

  it("rejects an empty size with a descriptive error", () => {
    expect(() => fitCanvas(fakeCanvas(), { width: 0, height: 10 }, 100, 1)).toThrow(/cannot fit/);
    expect(() => fitCanvas(fakeCanvas(), { width: 10, height: 10 }, 0, 1)).toThrow(/cannot fit/);
  });
});

describe("clientToWorld", () => {
  it("maps a pointer inside an offset, scaled element to world units", () => {
    const rect = { left: 10, top: 20, width: 150, height: 250 };
    expect(clientToWorld(rect, 10, 20, { width: 300, height: 500 })).toEqual({ x: 0, y: 0 });
    expect(clientToWorld(rect, 85, 145, { width: 300, height: 500 })).toEqual({ x: 150, y: 250 });
    expect(clientToWorld(rect, 160, 270, { width: 300, height: 500 })).toEqual({ x: 300, y: 500 });
  });
});
