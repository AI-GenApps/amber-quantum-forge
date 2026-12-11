import { describe, expect, it } from "vitest";
import { screenCss } from "../../src/theme/styles-screens";

const rule = (selector: string): string => {
  const line = screenCss.split("\n").find((entry) => entry.startsWith(selector));
  if (line === undefined) throw new Error(`missing rule ${selector}`);
  return line;
};

describe("home footer navigation over the key art", () => {
  it("sits on a near-opaque indigo panel so labels stay legible over bright board squares", () => {
    const foot = rule(".ch-home-foot {");
    const alpha = /background: rgba\(var\(--ch-ground-rgb, 23, 21, 58\), ([0-9.]+)\)/.exec(foot);
    expect(alpha).not.toBeNull();
    expect(Number(alpha?.[1])).toBeGreaterThanOrEqual(0.85);
  });

  it("dims the lower part of the key art on Home", () => {
    const scrim = rule(".ch-home .ch-backdrop::after");
    expect(scrim).toContain("linear-gradient(to bottom");
    expect(scrim).toContain("rgba(var(--ch-ground-rgb, 23, 21, 58), 0.94)");
  });
});
