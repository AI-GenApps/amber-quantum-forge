import { describe, expect, it } from "vitest";
import { screenCss } from "../../src/theme/styles-screens";

const rule = (selector: string): string => {
  const line = screenCss.split("\n").find((entry) => entry.startsWith(selector));
  if (line === undefined) throw new Error(`missing rule ${selector}`);
  return line;
};

describe("home visual hierarchy", () => {
  it("keeps footer labels legible on a near-opaque theme surface", () => {
    const foot = rule(".ch-home-foot {");
    const alpha = /background: rgba\(var\(--ch-ground-rgb, 23, 21, 58\), ([0-9.]+)\)/.exec(foot);
    expect(alpha).not.toBeNull();
    expect(Number(alpha?.[1])).toBeGreaterThanOrEqual(0.85);
  });

  it("uses a restrained wash from the active theme instead of a second full-screen image", () => {
    const home = rule(".ch-home {");
    expect(home).toContain("background-color: var(--wg-color-background)");
    expect(home).toContain("background-image: radial-gradient");
    expect(home).toContain("var(--ch-accent-rgb");
  });
});
