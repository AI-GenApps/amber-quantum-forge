import { createInterface } from "node:readline";
import { createEngine } from "./uci";

// UCI over stdin/stdout: `bun src/cli.ts`, then type `uci`, `isready`, `position ...`, `go ...`.
const engine = createEngine({
  onOutput: (line) => {
    process.stdout.write(`${line}\n`);
  },
});

const reader = createInterface({ input: process.stdin, terminal: false });

reader.on("line", (line) => {
  engine.send(line);
  if (line.trim() === "quit") {
    reader.close();
  }
});

reader.on("close", () => {
  engine.closeInput();
  engine.whenIdle().then(() => {
    process.stdin.destroy();
  });
});
