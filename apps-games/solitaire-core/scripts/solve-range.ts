import { encodeMoves } from "../src/codec";
import { solveDeal } from "../src/solver";
import { optionsOf, PROVE_BUDGET } from "./lib/keys";

const [key, first, step, count, budget] = process.argv.slice(2);
const options = optionsOf(key ?? "");
const start = Number(first);
const stride = Number(step);
const total = Number(count);
const limit = budget === undefined ? PROVE_BUDGET : Number(budget);

let nodes = 0;
let unwinnable = 0;
for (let i = 0; i < total; i++) {
  const seed = start + i * stride;
  const result = solveDeal({ options, seed }, { budget: limit });
  nodes += result.nodes;
  if (result.status === "unwinnable") unwinnable++;
  if (result.status === "winnable") {
    process.stdout.write(`${JSON.stringify({ seed, moves: encodeMoves(result.moves) })}\n`);
  }
}
process.stdout.write(`${JSON.stringify({ done: true, nodes, unwinnable })}\n`);
