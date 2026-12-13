import { spawn } from "node:child_process";
import { join } from "node:path";
import { ROOT } from "./keys";
import type { Cert } from "./write";

export interface RangeResult {
  readonly certs: Cert[];
  readonly nodes: number;
  readonly unwinnable: number;
}

const runWorker = (
  key: string,
  first: number,
  step: number,
  count: number,
  budget: number,
): Promise<RangeResult> =>
  new Promise((resolve, reject) => {
    const child = spawn(
      process.execPath,
      [
        join(ROOT, "scripts", "solve-range.ts"),
        key,
        String(first),
        String(step),
        String(count),
        String(budget),
      ],
      { stdio: ["ignore", "pipe", "inherit"] },
    );
    let text = "";
    child.stdout.on("data", (chunk: Buffer) => {
      text += chunk.toString();
    });
    child.on("error", reject);
    child.on("close", (code) => {
      if (code !== 0) {
        reject(new Error(`worker exited with ${code}`));
        return;
      }
      const certs: Cert[] = [];
      let nodes = 0;
      let unwinnable = 0;
      for (const line of text.split("\n")) {
        if (line.length === 0) continue;
        const row = JSON.parse(line) as {
          seed?: number;
          moves?: string;
          nodes?: number;
          unwinnable?: number;
        };
        if (row.seed !== undefined && row.moves !== undefined)
          certs.push({ seed: row.seed, moves: row.moves });
        if (row.nodes !== undefined) nodes = row.nodes;
        if (row.unwinnable !== undefined) unwinnable = row.unwinnable;
      }
      resolve({ certs, nodes, unwinnable });
    });
  });

export const scanRound = async (
  key: string,
  next: number,
  jobs: number,
  perJob: number,
  budget: number,
): Promise<RangeResult> => {
  const parts = await Promise.all(
    Array.from({ length: jobs }, (_, w) => runWorker(key, next + w, jobs, perJob, budget)),
  );
  const certs = parts.flatMap((part) => part.certs).sort((a, b) => a.seed - b.seed);
  return {
    certs,
    nodes: parts.reduce((sum, part) => sum + part.nodes, 0),
    unwinnable: parts.reduce((sum, part) => sum + part.unwinnable, 0),
  };
};
