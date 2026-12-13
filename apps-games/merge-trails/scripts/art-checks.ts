import { contrastRatio } from "../src/theme/contrast";
import { tileColour } from "../src/theme/palette";
import type { Raster } from "./art-alpha";

const hex = (r: number, g: number, b: number): string =>
  `#${[r, g, b].map((v) => Math.round(v).toString(16).padStart(2, "0")).join("")}`;

export interface CentreReport {
  /** Mean colour of the central 50% of the tile. */
  readonly measured: string;
  readonly expected: string;
  /** Largest per-channel difference between measured and expected (0 to 255). */
  readonly channelDelta: number;
  /** Mean standard deviation of the three channels over the central 50% (0 = flat). */
  readonly spread: number;
  /** Contrast of the number colour the game draws on this tile over the measured colour. */
  readonly numberContrast: number;
}

const channels = (value: string): number[] =>
  [1, 3, 5].map((offset) => Number.parseInt(value.slice(offset, offset + 2), 16));

/** Checks a tier tile's centre against the app palette: the game draws a number over the art. */
export function centreReport(tile: Raster, tier: number): CentreReport {
  const { width, height, data } = tile;
  const x0 = Math.floor(width * 0.25);
  const x1 = Math.ceil(width * 0.75);
  const y0 = Math.floor(height * 0.25);
  const y1 = Math.ceil(height * 0.75);
  const sum = [0, 0, 0];
  const squares = [0, 0, 0];
  let count = 0;
  for (let y = y0; y < y1; y += 1) {
    for (let x = x0; x < x1; x += 1) {
      for (let c = 0; c < 3; c += 1) {
        const v = data[(y * width + x) * 4 + c] ?? 0;
        sum[c] = (sum[c] ?? 0) + v;
        squares[c] = (squares[c] ?? 0) + v * v;
      }
      count += 1;
    }
  }
  const mean = sum.map((s) => s / count);
  const spread =
    squares
      .map((q, c) => Math.sqrt(Math.max(0, q / count - (mean[c] ?? 0) ** 2)))
      .reduce((a, b) => a + b, 0) / 3;
  const measured = hex(mean[0] ?? 0, mean[1] ?? 0, mean[2] ?? 0);
  const colour = tileColour(tier, "normal");
  const expected = channels(colour.bg);
  const channelDelta = Math.max(
    ...channels(measured).map((v, c) => Math.abs(v - (expected[c] ?? 0))),
  );
  return {
    measured,
    expected: colour.bg,
    channelDelta,
    spread: Math.round(spread * 10) / 10,
    numberContrast: Math.round(contrastRatio(measured, colour.fg) * 100) / 100,
  };
}

/** Alpha of the four corner pixels and the share of fully transparent pixels. */
export function alphaReport(image: Raster): { corners: number[]; transparentShare: number } {
  const { width, height, data } = image;
  const at = (x: number, y: number): number => data[(y * width + x) * 4 + 3] ?? 255;
  let clear = 0;
  for (let i = 3; i < data.length; i += 4) if ((data[i] ?? 255) === 0) clear += 1;
  return {
    corners: [at(0, 0), at(width - 1, 0), at(0, height - 1), at(width - 1, height - 1)],
    transparentShare: Math.round((clear / (width * height)) * 1000) / 1000,
  };
}
