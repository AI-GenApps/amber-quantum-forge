import { expect, test } from "bun:test";
import { existsSync, readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { ROOT } from "./toolchain";

interface Step {
  readonly name?: string;
  readonly uses?: string;
  readonly run?: string;
  readonly if?: string;
  readonly with?: Record<string, string | number>;
}

interface Workflow {
  on: { workflow_dispatch: { inputs: Record<string, { options: string[] }> } } & Record<
    string,
    unknown
  >;
  permissions: Record<string, string>;
  jobs: Record<string, { steps: Step[] }>;
}

const raw = readFileSync(join(ROOT, ".github/workflows/game-ios.yml"), "utf8");
const workflow = Bun.YAML.parse(raw) as Workflow;
const steps = workflow.jobs.unsigned?.steps ?? [];
const text = steps.map((step) => step.run ?? "").join("\n");

const iosSlugs = readdirSync(join(ROOT, "apps-games"), { withFileTypes: true })
  .filter((entry) => entry.isDirectory() && existsSync(join(ROOT, "apps-games", entry.name, "ios")))
  .map((entry) => entry.name)
  .sort();

test("the game choice is every apps-games project with an ios/ dir", () => {
  expect([...(workflow.on.workflow_dispatch.inputs.game?.options ?? [])].sort()).toEqual(iosSlugs);
});

test("it is manual only, read-only and every action is pinned by SHA", () => {
  expect(Object.keys(workflow.on)).toEqual(["workflow_dispatch"]);
  expect(workflow.permissions).toEqual({ contents: "read" });
  for (const step of steps) if (step.uses) expect(step.uses).toMatch(/@[0-9a-f]{40}$/);
});

test("it syncs iOS after the web build, archives without signing and uploads nothing to Apple", () => {
  expect(text).toContain("bun run build:production");
  expect(text).toContain('node scripts/verify.mjs ios "$mode"');
  expect(steps.find((step) => step.name === "Fetch Firebase iOS config")?.if).toBe(
    "inputs.game != 'two-player-mobile'",
  );
  expect(text.indexOf("bun run build")).toBeLessThan(text.indexOf("cap sync ios"));
  expect(text.indexOf("cap sync ios")).toBeLessThan(text.indexOf("xcodebuild"));
  expect(text).toContain("CODE_SIGNING_ALLOWED=NO");
  expect(text).toContain("archive");
  expect(raw).not.toMatch(/altool|notarytool|upload-testflight|app-store-connect|exportArchive/i);
});

test("the Firebase plist comes from Vercel mobile-ci, is optional and is stripped from the artifact", () => {
  const fetch = steps.find((step) => step.name === "Fetch Firebase iOS config");
  expect(fetch?.run).toContain("--environment=mobile-ci");
  expect(fetch?.run).toContain("_IOS_GOOGLE_SERVICE_INFO_PLIST_PRODUCTION");
  expect(fetch?.run).toContain("exit 0");
  const collect = steps.find((step) => step.name?.startsWith("Collect the app"));
  expect(collect?.run).toContain("GoogleService-Info.plist");
  expect(collect?.run).toContain("-delete");
  expect(steps.at(-1)?.if).toBe("always()");
});
