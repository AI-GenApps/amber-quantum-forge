import { spawnSync } from "node:child_process";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";

describe("real Worker", () => {
  it("runs src/worker.ts inside a bun Worker and answers over postMessage", () => {
    const result = spawnSync("bun", [resolve(__dirname, "fixtures/worker-host.ts")], {
      encoding: "utf8",
      timeout: 90000,
    });
    expect(result.stderr).toBe("");
    expect(result.stdout).toMatch(/^bestmove [a-h][1-8][a-h][1-8]/);
    expect(result.status).toBe(0);
  });
});
