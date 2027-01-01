// @vitest-environment node
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { expect, it } from "vitest";
import { GAME_TITLE } from "../src/brand";

it("index.html carries the public name", () => {
  const html = readFileSync(join(import.meta.dirname, "../index.html"), "utf8");
  expect(html).toContain(`<title>${GAME_TITLE}</title>`);
});
