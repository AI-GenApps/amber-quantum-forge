import { describe, expect, it } from "vitest";
import { baseCss } from "../src/styles/base";
import { battleCss } from "../src/styles/battle";
import { landscapeCss } from "../src/styles/landscape";
import { screensCss } from "../src/styles/screens";

/** Splits a stylesheet into its top-level rules: `{ prelude, body }`. */
const topLevel = (css: string): { prelude: string; body: string }[] => {
  const rules: { prelude: string; body: string }[] = [];
  let depth = 0;
  let start = 0;
  let open = 0;
  for (let i = 0; i < css.length; i += 1) {
    if (css[i] === "{") {
      if (depth === 0) open = i;
      depth += 1;
    } else if (css[i] === "}") {
      depth -= 1;
      if (depth === 0) {
        rules.push({ prelude: css.slice(start, open).trim(), body: css.slice(open + 1, i) });
        start = i + 1;
      }
    }
  }
  return rules;
};

describe("the landscape stylesheet keeps portrait output unchanged", () => {
  const rules = topLevel(landscapeCss("/art/key.webp"));

  it("outside a media query it only hides the landscape-only elements", () => {
    const plain = rules.filter((rule) => !rule.prelude.startsWith("@media"));
    expect(plain.map((rule) => [rule.prelude, rule.body.trim()])).toEqual([
      [".cc-scenery", "display: none;"],
      [".cc-hud-keys", "display: none;"],
    ]);
  });

  it("every media query needs a landscape aspect ratio (or is the touch-only hint rule)", () => {
    const queries = rules.filter((rule) => rule.prelude.startsWith("@media"));
    expect(queries.length).toBeGreaterThanOrEqual(3);
    for (const query of queries) {
      const wide = query.prelude.includes("min-aspect-ratio: 6/5");
      const touch = query.prelude === "@media (hover: none) and (pointer: coarse)";
      expect(wide || touch, query.prelude).toBe(true);
    }
  });

  it("the older portrait stylesheets no longer carry landscape rules of their own", () => {
    for (const css of [baseCss, screensCss.split("@media")[0] ?? "", battleCss]) {
      expect(css).not.toContain("min-aspect-ratio");
    }
  });

  it("works without key art", () => {
    expect(landscapeCss(null)).not.toContain("url(");
  });
});
