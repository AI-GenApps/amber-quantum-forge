import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { parseInfo, spawnCli } from "./helpers";

const CLI = join(import.meta.dirname, "..", "src", "cli.ts");

describe("CLI over stdin and stdout", () => {
  it("runs a whole session: uci, isready, position fen, go depth 15, stop, quit", async () => {
    const cli = spawnCli(CLI);
    cli.send("uci");
    await cli.waitFor((line) => line === "uciok");
    cli.send("isready");
    await cli.waitFor((line) => line === "readyok");
    cli.send("position fen r1bqkb1r/pppp1ppp/2n2n2/4p3/2B1P3/5N2/PPPP1PPP/RNBQK2R w KQkq - 4 4");
    cli.send("go depth 15");
    await cli.waitFor((line) => line.startsWith("bestmove"));
    const infos = cli.lines
      .map((line) => parseInfo(line))
      .filter((info) => info !== null && info.bound === "");
    expect(infos.at(-1)?.depth).toBe(15);
    expect(infos.map((info) => info?.depth)).toEqual(
      Array.from({ length: 15 }, (_, index) => index + 1),
    );
    cli.send("go infinite");
    await cli.waitFor(
      (line) =>
        line.startsWith("info depth 6") &&
        cli.lines.filter((l) => l.startsWith("info depth 1 ")).length === 2,
    );
    cli.send("stop");
    await cli.waitFor(
      (line) =>
        line.startsWith("bestmove") &&
        cli.lines.filter((l) => l.startsWith("bestmove")).length === 2,
    );
    cli.send("quit");
    expect(await cli.closed).toBe(0);
  }, 120000);

  it("honours stop within 50 ms of the engine seeing it (round trip through the pipes)", async () => {
    const cli = spawnCli(CLI);
    cli.send("position startpos");
    const latencies: number[] = [];
    for (let round = 0; round < 5; round++) {
      cli.lines.length = 0;
      cli.send("go infinite");
      await cli.waitFor((line) => line.startsWith("info depth 7"));
      await new Promise((resolve) => setTimeout(resolve, 30 + round * 53));
      const sent = performance.now();
      cli.send("stop");
      await cli.waitFor((line) => line.startsWith("bestmove"));
      latencies.push(performance.now() - sent);
    }
    cli.send("quit");
    await cli.closed;
    expect(Math.max(...latencies)).toBeLessThan(50);
  }, 60000);

  it("finishes a bounded search when stdin simply ends", async () => {
    const cli = spawnCli(CLI);
    cli.send("position startpos moves e2e4");
    cli.send("go depth 9");
    cli.end();
    expect(await cli.closed).toBe(0);
    expect(cli.lines.some((line) => line.startsWith("info depth 9 "))).toBe(true);
    expect(cli.lines.at(-1)?.startsWith("bestmove")).toBe(true);
  }, 60000);

  it("does not mix the output of two searches", async () => {
    const cli = spawnCli(CLI);
    cli.send("position startpos");
    cli.send("go infinite");
    await cli.waitFor((line) => line.startsWith("info depth 5 "));
    cli.send("stop");
    cli.send("position fen 4k3/8/8/8/8/8/4PPPP/4K2R w K - 0 1");
    cli.send("go depth 5");
    await cli.waitFor(
      (line) =>
        line.startsWith("bestmove") &&
        cli.lines.filter((l) => l.startsWith("bestmove")).length === 2,
    );
    const split = cli.lines.findIndex((line) => line.startsWith("bestmove"));
    const second = cli.lines
      .slice(split + 1)
      .map((line) => parseInfo(line))
      .filter((info) => info !== null && info.bound === "");
    expect(second.map((info) => info?.depth)).toEqual([1, 2, 3, 4, 5]);
    cli.send("quit");
    await cli.closed;
  }, 60000);

  it("reports perft through the CLI", async () => {
    const cli = spawnCli(CLI);
    cli.send("position fen bqnb1rkr/pp3ppp/3ppn2/2p5/5P2/P2P4/NPP1P1PP/BQ1BNRKR w HFhf - 2 9");
    cli.send("setoption name UCI_Chess960 value true");
    cli.send("go perft 4");
    await cli.waitFor((line) => line.startsWith("Nodes searched"));
    expect(cli.lines.at(-1)).toBe("Nodes searched: 326672");
    cli.send("quit");
    await cli.closed;
  }, 60000);
});
