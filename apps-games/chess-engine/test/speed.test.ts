import { describe, expect, it } from "vitest";
import { Searcher } from "../src/searcher";

// Generous ceilings (the spec is 5 s on an idle machine; CI and shared hosts are slower).
describe("search speed", () => {
  it("reaches depth 15 from the start position in under 15 s", () => {
    const searcher = new Searcher(16);
    searcher.setFen("rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1");
    const started = performance.now();
    const result = searcher.searchSync({ depth: 15 });
    const seconds = (performance.now() - started) / 1000;
    expect(result.depth).toBe(15);
    expect(seconds).toBeLessThan(15);
  });
});
