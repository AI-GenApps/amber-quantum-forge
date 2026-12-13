import { describe, expect, it } from "vitest";
import { attachEngine, type WorkerScope } from "../src/worker-scope";

const fakeScope = () => {
  const out: string[] = [];
  const scope: WorkerScope = {
    postMessage: (message) => out.push(message),
    onmessage: null,
  };
  const post = (data: unknown) => scope.onmessage?.({ data });
  const waitFor = async (predicate: (line: string) => boolean): Promise<void> => {
    const deadline = Date.now() + 30000;
    while (!out.some(predicate)) {
      if (Date.now() > deadline) throw new Error(`timed out: ${out.join("\n")}`);
      await new Promise((resolve) => setTimeout(resolve, 10));
    }
  };
  return { scope, out, post, waitFor };
};

describe("worker message protocol", () => {
  it("answers uci and isready with one message per output line", async () => {
    const { scope, out, post, waitFor } = fakeScope();
    attachEngine(scope);
    post("uci");
    await waitFor((line) => line === "uciok");
    expect(out.some((line) => line.startsWith("id name"))).toBe(true);
    post("isready");
    await waitFor((line) => line === "readyok");
    expect(out.every((line) => !line.includes("\n"))).toBe(true);
  });

  it("searches and stops through messages, and accepts several commands in one message", async () => {
    const { scope, out, post, waitFor } = fakeScope();
    attachEngine(scope);
    post("position startpos\ngo depth 6");
    await waitFor((line) => line.startsWith("bestmove"));
    out.length = 0;
    post("position startpos");
    post("go infinite");
    await waitFor((line) => line.startsWith("info depth"));
    post("stop");
    await waitFor((line) => line.startsWith("bestmove"));
    expect(out.filter((line) => line.startsWith("bestmove"))).toHaveLength(1);
  });

  it("ignores non-string messages and detaches cleanly", async () => {
    const { scope, out, post } = fakeScope();
    const detach = attachEngine(scope);
    post({ not: "a string" });
    post(42);
    expect(out).toEqual([]);
    detach();
    expect(scope.onmessage).toBeNull();
  });
});
