import { loadPosition } from "../src/content/prove";
import { PUZZLES } from "../src/content/puzzles";
import { objectiveLabel } from "../src/content/types";
import { verifyPuzzle } from "../src/content/verify";
import { toSan } from "../src/san";

const verify = process.argv.includes("--verify");
let failures = 0;
let totalNodes = 0;

console.log("id     objective             nodes     proven  forced first moves");
for (const puzzle of PUZZLES) {
  const started = performance.now();
  const result = verifyPuzzle(puzzle);
  const elapsed = Math.round(performance.now() - started);
  const proof = result.proof;
  const position = loadPosition(puzzle.fen);
  const forced = proof ? proof.forcedFirstMoves.map((move) => toSan(position, move)).join(" ") : "";
  const nodes = proof?.nodes ?? 0;
  totalNodes += nodes;
  const label =
    objectiveLabel(puzzle.objective) +
    (puzzle.objective.minGain ? ` (${puzzle.objective.minGain})` : "");
  console.log(
    `${puzzle.id}  ${label.padEnd(20)} ${String(nodes).padStart(9)}  ${proof?.proven ? "yes   " : "NO    "}  ${forced}  ${elapsed}ms`,
  );
  for (const problem of result.problems) {
    failures++;
    console.log(`    problem: ${problem}`);
  }
}
console.log(`puzzles ${PUZZLES.length}, nodes ${totalNodes}, problems ${failures}`);
if (verify && (failures > 0 || PUZZLES.length !== 60)) process.exit(1);
