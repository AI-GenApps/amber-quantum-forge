import { expect, test } from "bun:test";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { ROOT } from "./toolchain";

interface Workflow {
  on: Record<string, { branches?: string[]; paths?: string[] }>;
  permissions: Record<string, string>;
  concurrency: { group: string; "cancel-in-progress": boolean };
  jobs: Record<
    string,
    {
      name?: string;
      needs?: string | string[];
      if?: string;
      "timeout-minutes"?: number;
      permissions?: Record<string, string>;
      strategy?: { "fail-fast"?: boolean; matrix?: { shard?: number[] } };
      steps: { uses?: string; run?: string; env?: Record<string, string> }[];
    }
  >;
}

const SLUGS = [
  "lantern-loops",
  "floodplain-dispatch",
  "cloud-observatory",
  "the-last-window",
  "dress-rehearsal",
  "lost-parcel-desk",
  "chess",
  "solitaire",
  "tide-tiles",
  "hex-hive",
  "drop-fuse",
  "merge-trails",
  "element-forge",
  "crowd-cannon",
  "two-player",
];

const raw = readFileSync(join(ROOT, ".github/workflows/web-games-ci.yml"), "utf8");
const workflow = Bun.YAML.parse(raw) as Workflow;
const steps = workflow.jobs.quality?.steps ?? [];
const commands = steps.flatMap((step) => (step.run ? [step.run] : []));

test("the workflow triggers on push to main and pull requests with identical path filters", () => {
  expect(Object.keys(workflow.on).sort()).toEqual(["pull_request", "push"]);
  expect(workflow.on.push?.branches).toEqual(["main"]);
  expect(workflow.on.pull_request?.paths).toEqual(workflow.on.push?.paths);
});

test("path filters cover the kit, every game app and core, the chess engine, the lockfile and the workflow", () => {
  const expected = [
    "apps-games/web-kit/**",
    ...SLUGS.flatMap((slug) => [`apps-games/${slug}/**`, `apps-games/${slug}-core/**`]),
    "apps-games/two-player-shared/**",
    "apps-games/arcade-contract/**",
    "apps-games/arcade-online/**",
    "apps-games/chess-engine/**",
    "packages/api/src/games/chess/**",
    "packages/api/src/games/arcade/**",
    "packages/api/src/games/solitaire/**",
    // Epic 33: the shared match service, Ludo's adapter and the core package.
    "packages/api/src/games/match/**",
    "packages/api/src/games/ludo/**",
    "packages/match-core/**",
    "apps/relay/**",
    "packages/db/scripts/**",
    "packages/api/test/**",
    "packages/db/src/schema.ts",
    "packages/db/src/schema-chess.ts",
    "packages/db/src/schema-arcade.ts",
    "packages/db/src/schema-solitaire.ts",
    "packages/db/migrations/**",
    "apps/web/app/api/chess/**",
    "apps/web/app/arcade/**",
    "scripts/ci-affected.ts",
    "scripts/ci-graph.ts",
    "bun.lock",
    "package.json",
    ".github/workflows/web-games-ci.yml",
  ];
  expect([...(workflow.on.push?.paths ?? [])].sort()).toEqual([...expected].sort());
});

test("the Bun version is derived from the packageManager field, not hard-coded", () => {
  const pkg = JSON.parse(readFileSync(join(ROOT, "package.json"), "utf8")) as {
    packageManager: string;
  };
  expect(pkg.packageManager).toMatch(/^bun@\d+\.\d+\.\d+$/);
  expect(raw).toContain("packageManager");
  expect(raw).not.toContain(pkg.packageManager.replace("bun@", '"'));
  expect(raw).not.toMatch(/BUN_VERSION/);
});

test("install, typecheck, test and build run in that order and preserve root fallback scripts", () => {
  const rootScripts = JSON.parse(readFileSync(join(ROOT, "package.json"), "utf8"))
    .scripts as Record<string, string>;
  const tail = commands.slice(-4);
  expect(tail[0]).toBe("bun install --frozen-lockfile");
  expect(tail[1]).toContain("bun run web-games:typecheck");
  expect(tail[2]).toContain("bun run web-games:test");
  expect(tail[3]).toContain("bun run web-games:build");
  for (const name of ["typecheck", "test", "build"]) {
    const flags = name === "test" ? "--sequential --no-exit-on-error " : "";
    const exclude = name === "test" ? "--filter '!@web-games/two-player-core' " : "";
    expect(rootScripts[`web-games:${name}`]).toBe(
      `bun run ${flags}--filter '@web-games/*' ${exclude}${name}`,
    );
  }
});

test("dependency-aware changes job gates every heavy job and feeds an aggregate gate", () => {
  expect(workflow.jobs.changes).toBeDefined();
  for (const jobName of [
    "quality",
    "two_player_core",
    "chess_api",
    "arcade_api",
    "solitaire_api",
  ]) {
    expect(workflow.jobs[jobName]?.needs).toBe("changes");
    expect(workflow.jobs[jobName]?.if).toContain(`needs.changes.outputs.${jobName}`);
  }
  expect(workflow.jobs.gate?.if).toBe("always()");
});

test("the job that typechecks, tests and builds keeps its name", () => {
  expect(workflow.jobs.quality?.name).toBe("Typecheck, test, build");
});

test("the quality job skips chess-core's slow self-play cases and chess_api still runs them", () => {
  const testStep = steps.find((step) => step.run?.includes("bun run web-games:test"));
  expect(testStep?.env?.CHESS_FAST).toBe("1");
  const chessApi = workflow.jobs.chess_api?.steps ?? [];
  const full = chessApi.find((step) => step.run === "bun run --filter @web-games/chess-core test");
  expect(full).toBeDefined();
  expect(full?.env?.CHESS_FAST).toBeUndefined();
});

test("least privilege, superseded runs are cancelled and the job has a timeout", () => {
  expect(workflow.permissions).toEqual({ contents: "read" });
  expect(workflow.concurrency["cancel-in-progress"]).toBe(true);
  expect(workflow.concurrency.group).toContain("web-games");
  const timeout = workflow.jobs.quality?.["timeout-minutes"] ?? 0;
  expect(timeout).toBeGreaterThan(0);
  expect(timeout).toBeLessThanOrEqual(30);
});

test("two-player-core tests run in their own sharded job inside the workflow-wide gating", () => {
  const job = workflow.jobs.two_player_core;
  expect(job).toBeDefined();
  // Gating is the workflow-level path filter, so the job needs no `if:` of its own, and the
  // workflow-level least-privilege permissions apply (no job-level override widens them).
  expect(job?.permissions).toBeUndefined();
  expect(workflow.permissions).toEqual({ contents: "read" });
  expect(workflow.concurrency["cancel-in-progress"]).toBe(true);
  const timeout = job?.["timeout-minutes"] ?? 0;
  expect(timeout).toBeGreaterThan(0);
  expect(timeout).toBeLessThanOrEqual(30);
  const shards = job?.strategy?.matrix?.shard ?? [];
  expect(shards.length).toBeGreaterThanOrEqual(2);
  expect(job?.strategy?.["fail-fast"]).toBe(false);
  const jobCommands = (job?.steps ?? []).flatMap((step) => (step.run ? [step.run] : []));
  expect(jobCommands).toContain("bun install --frozen-lockfile");
  const testStep = jobCommands.find((c) => c.includes("@web-games/two-player-core"));
  expect(testStep).toBe(
    `bun run --filter @web-games/two-player-core test --shard=\${{ matrix.shard }}/${shards.length}`,
  );
  expect(job?.name).toContain(`/${shards.length}`);
  // The package is excluded from the quality job's test step, so exactly one place runs it.
  expect(commands).not.toContain("bun run --filter @web-games/two-player-core test");
});

test("no browser, device or deploy steps run in CI", () => {
  expect(raw).not.toMatch(/playwright|chromium|emulator|gradle|xcodebuild|vercel|secrets\./i);
});

test("an arcade API job mirrors the chess API job: Postgres, migrations, core and API tests", () => {
  const job = workflow.jobs.arcade_api;
  expect(job).toBeDefined();
  const arcadeCommands = (job?.steps ?? []).flatMap((step) => (step.run ? [step.run] : []));
  expect(arcadeCommands).toContain("bun install --frozen-lockfile");
  expect(arcadeCommands).toContain("bun run --cwd packages/db db:migrate");
  expect(arcadeCommands).toContain("bun run --filter @repo/api typecheck");
  expect(arcadeCommands).toContain("bun run --filter @repo/api test");
  expect(arcadeCommands.some((c) => c.includes("@web-games/arcade-contract"))).toBe(true);
  // Explicit filters, never the `*-core` glob: that would also run chess-core's 365-day variant
  // test (and the other games' cores), which other jobs own and which times out here.
  const coreStep = arcadeCommands.find((c) => c.includes("@web-games/arcade-contract"));
  expect(coreStep).not.toContain("*");
  const filters = [...(coreStep ?? "").matchAll(/--filter\s+'([^']+)'/g)].map((m) => m[1]);
  expect(filters.sort()).toEqual(
    [
      "@web-games/arcade-contract",
      "@web-games/drop-fuse-core",
      "@web-games/crowd-cannon-core",
      "@web-games/element-forge-core",
      "@web-games/hex-hive-core",
      "@web-games/merge-trails-core",
      "@web-games/tide-tiles-core",
    ].sort(),
  );
  expect(job?.["timeout-minutes"]).toBeLessThanOrEqual(30);
  expect(raw).toContain("ARCADE_TEST_DATABASE_URL");
});
