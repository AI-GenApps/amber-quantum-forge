import { chooseMove, PERSONAS, parseFen, personaBook } from "@web-games/chess-core";
import { describe, expect, it } from "vitest";

const MIDDLE_GAMES: readonly string[] = [
  "r1bq1rk1/ppp2ppp/2np1n2/2b1p3/2B1P3/2NP1N2/PPP2PPP/R1BQ1RK1 w - - 0 7",
  "r3k2r/p1ppqpb1/bn2pnp1/3PN3/1p2P3/2N2Q1p/PPPBBPPP/R3K2R w KQkq - 0 1",
  "2rq1rk1/pp2bppp/2n1pn2/3p4/3P1B2/2NBPN2/PP3PPP/R2Q1RK1 b - - 0 10",
];

const LIMIT_MS = 1500;

const cpuMs = (run: () => unknown): number => {
  const start = process.cpuUsage();
  run();
  const used = process.cpuUsage(start);
  return (used.user + used.system) / 1000;
};

describe("AI move time", () => {
  it("keeps the slowest move of every persona under 1.5 s on a middle game", () => {
    const rows: string[] = [];
    let slowest = 0;
    for (const persona of PERSONAS) {
      let worst = 0;
      for (const [index, fen] of MIDDLE_GAMES.entries()) {
        const parsed = parseFen(fen);
        if (!parsed.ok) throw new Error(fen);
        const run = () => chooseMove(parsed.position, persona, 17 + index, personaBook(persona.id));
        const best = Math.min(cpuMs(run), cpuMs(run));
        worst = Math.max(worst, best);
      }
      slowest = Math.max(slowest, worst);
      rows.push(`${persona.id.padEnd(9)}${worst.toFixed(0).padStart(6)} ms`);
    }
    console.log(`slowest move per persona (CPU time, best of two)\n${rows.join("\n")}`);
    expect(slowest).toBeLessThan(LIMIT_MS);
  }, 120000);
});
