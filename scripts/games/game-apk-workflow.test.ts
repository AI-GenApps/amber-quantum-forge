import { expect, test } from "bun:test";
import { existsSync, readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { artifactNames, describeArtifact, parseBadging } from "./apk-metadata";
import { flutterGames, isWebGame } from "./registry";
import { ROOT } from "./toolchain";

interface Step {
  readonly name?: string;
  readonly uses?: string;
  readonly run?: string;
  readonly if?: string;
  readonly env?: Record<string, string>;
  readonly with?: Record<string, string | number>;
}

interface Job {
  readonly needs?: string;
  readonly if?: string;
  readonly env?: Record<string, string>;
  readonly steps: Step[];
}

interface Workflow {
  on: {
    workflow_dispatch: {
      inputs: Record<string, { type: string; default?: string; options: string[] }>;
    };
  } & Record<string, unknown>;
  permissions: Record<string, string>;
  concurrency: { group: string };
  jobs: Record<string, Job>;
}

const raw = readFileSync(join(ROOT, ".github/workflows/game-apk.yml"), "utf8");
const workflow = Bun.YAML.parse(raw) as Workflow;
const inputs = workflow.on.workflow_dispatch.inputs;
const allSteps = Object.values(workflow.jobs).flatMap((job) => job.steps);
const commands = allSteps.flatMap((step) => (step.run ? [step.run] : []));

// Capacitor games are exactly the web games that ship an android/ project.
const capacitorSlugs = readdirSync(join(ROOT, "apps-games"), { withFileTypes: true })
  .filter(
    (entry) => entry.isDirectory() && existsSync(join(ROOT, "apps-games", entry.name, "android")),
  )
  .map((entry) => entry.name)
  .sort();
const flutterIds = [
  "ludo",
  "meme_court",
  "merge_relay",
  "pocket_biome",
  "sixty_second_heist",
  "snapquest",
] as const;

function caseLabels(script: string, pattern: RegExp): string[] {
  const match = pattern.exec(script);
  return (match?.[1] ?? "").split("|").sort();
}

test("the game choice is every apps-games project with an android/ dir plus the Flutter IDs", () => {
  expect(capacitorSlugs.length).toBeGreaterThan(0);
  expect([...inputs.game.options].sort()).toEqual([...capacitorSlugs, ...flutterIds].sort());
  expect(inputs.game.type).toBe("choice");
});

test("the Flutter IDs in the workflow are the Flutter games of the registry", () => {
  expect(
    flutterGames()
      .map((game) => game.id)
      .sort(),
  ).toEqual([...flutterIds].sort());
  expect(flutterGames().every((game) => !isWebGame(game))).toBe(true);
  for (const id of flutterIds) expect(existsSync(join(ROOT, "apps-native/games", id))).toBe(true);
});

test("the validation step lists exactly the same games as the choice", () => {
  const script = workflow.jobs.plan?.steps.find((step) => step.run?.includes("case"))?.run ?? "";
  const capacitor = caseLabels(script, /\n\s+([a-z0-9|-]+\|[a-z0-9|-]+)\) kind=capacitor/);
  const flutter = caseLabels(script, /\n\s+([a-z0-9_|]+\|[a-z0-9_|]+)\) kind=flutter/);
  expect(capacitor).toEqual(capacitorSlugs);
  expect(flutter).toEqual([...flutterIds].sort());
  expect(script).toContain("Unknown game");
  expect(script).toContain("exit 1");
});

test("variant is debug, release or both and defaults to both", () => {
  expect(inputs.variant?.type).toBe("choice");
  expect(inputs.variant?.options).toEqual(["debug", "release", "both"]);
  expect(inputs.variant?.default).toBe("both");
  expect(workflow.jobs.plan?.steps.some((step) => step.run?.includes("Unknown variant"))).toBe(
    true,
  );
});

test("a Thumbfoolery debug APK can use either server; staging is the default", () => {
  expect(inputs.server?.options).toEqual(["staging", "production"]);
  expect(inputs.server?.default).toBe("staging");
  const build = workflow.jobs.capacitor?.steps.find(
    (step) => step.name === "Build the web app and sync Android",
  );
  expect(build?.run).toContain("mode=production");
  expect(build?.run).toContain('if [[ "$VARIANT" == debug ]]; then mode="$SERVER"; fi');
});

test("it is manual only, read-only, serialised per game and every action is pinned by SHA", () => {
  expect(Object.keys(workflow.on)).toEqual(["workflow_dispatch"]);
  expect(workflow.permissions).toEqual({ contents: "read" });
  expect(workflow.concurrency.group).toContain("inputs.game");
  for (const step of allSteps) if (step.uses) expect(step.uses).toMatch(/@[0-9a-f]{40}$/);
});

test("only the release path reads signing secrets, and the debug variant never needs them", () => {
  for (const job of ["capacitor", "flutter"]) {
    const steps = workflow.jobs[job]?.steps ?? [];
    const withSecrets = steps.filter((step) => JSON.stringify(step).includes("secrets."));
    expect(withSecrets.length).toBeGreaterThan(0);
    for (const step of withSecrets) expect(step.if ?? "").toContain("inputs.variant != 'debug'");
  }
  const secretNames = new Set([...raw.matchAll(/secrets\.([A-Z0-9_]+)/g)].map((m) => m[1]));
  expect([...secretNames].sort()).toEqual([
    "ANDROID_KEYSTORE_BASE64",
    "ANDROID_KEY_ALIAS",
    "ANDROID_KEY_PASSWORD",
    "ANDROID_STORE_PASSWORD",
    "GOOGLE_SERVICES_JSON_BASE64",
  ]);
  for (const name of ["capacitor", "flutter"]) {
    const decode = workflow.jobs[name]?.steps.find(
      (step) => step.name === "Decode release keystore",
    );
    expect(decode?.if).toBe("inputs.variant != 'debug'");
    expect(decode?.run).toContain("exit 1");
    expect(decode?.run).toContain("are not set");
  }
});

test("the decoded keystore is always deleted and variables stay public build config only", () => {
  for (const job of ["capacitor", "flutter"]) {
    const last = workflow.jobs[job]?.steps.at(-1);
    expect(last?.if).toBe("always()");
    expect(last?.run).toContain("rm -f");
  }
  const vars = [...raw.matchAll(/vars\.([A-Z0-9_]+)/g)].map((m) => m[1]);
  expect(new Set(vars)).toEqual(
    new Set([
      "VITE_API_BASE_URL",
      "VITE_FIREBASE_API_KEY",
      "VITE_FIREBASE_AUTH_DOMAIN",
      "VITE_FIREBASE_PROJECT_ID",
      "VITE_FIREBASE_APP_ID",
      "GAMES_API_BASE_URL",
      "LUDO_API_BASE_URL",
    ]),
  );
});

test("the Capacitor release runs in the per-game environment games-<game>-release, debug in none", () => {
  const job = workflow.jobs.capacitor as unknown as { environment?: string };
  expect(job.environment).toContain("inputs.variant != 'debug'");
  expect(job.environment).toContain("format('games-{0}-release'");
  // The slug crowd-cannon is the store name Glimmerhorn: its environment is games-glimmerhorn-release.
  expect(job.environment).toContain(
    "inputs.game == 'crowd-cannon' && 'glimmerhorn' || inputs.game",
  );
  // The Flutter job keeps reading repository secrets; Ludo's AAB workflow has its own environment.
  expect(
    (workflow.jobs.flutter as unknown as { environment?: string }).environment,
  ).toBeUndefined();
});

test("the Firebase config comes from an environment secret, is checked and never committed", () => {
  const step = workflow.jobs.capacitor?.steps.find(
    (entry) => entry.name === "Write Firebase config",
  );
  expect(step?.if).toBe("inputs.variant != 'debug' && inputs.game != 'two-player-mobile'");
  expect(step?.run).toContain("google-services.json");
  expect(step?.run).toContain("base64 --decode");
  expect(step?.run).toContain("::warning");
  expect(step?.run).toContain("sys.exit");
});

test("the Capacitor job builds the web app, syncs Android, runs Gradle and signs after the build", () => {
  const job = workflow.jobs.capacitor;
  expect(job?.if).toContain("capacitor");
  const text = (job?.steps ?? []).map((step) => step.run ?? "").join("\n");
  expect(text).toContain("bun run build");
  expect(text).toContain("bunx cap sync android");
  expect(text).toContain("assembleDebug");
  expect(text).toContain("assembleRelease");
  expect(text.indexOf("cap sync")).toBeLessThan(text.indexOf("gradlew"));
  expect(text.indexOf("assembleRelease")).toBeLessThan(text.indexOf("zipalign"));
  expect(text.indexOf("zipalign")).toBeLessThan(text.indexOf('apksigner" sign'));
  // Google Play needs a signed App Bundle: it is built with the APK and signed with jarsigner.
  expect(text).toContain("bundleRelease");
  expect(text.indexOf("bundleRelease")).toBeLessThan(text.indexOf("jarsigner -keystore"));
  expect(text).toContain('jarsigner -verify "$out/$GAME-release.aab"');
  const java = job?.steps.find((step) => step.uses?.includes("setup-java"));
  expect(java?.with?.["java-version"]).toBe("21");
});

test("the Flutter job reuses the games CLI build for debug and production release", () => {
  const text = (workflow.jobs.flutter?.steps ?? []).map((step) => step.run ?? "").join("\n");
  expect(text).toContain("--mode debug --environment debug");
  expect(text).toContain("--mode release --environment production");
  expect(text).toContain("flutter pub get --enforce-lockfile");
});

test("APKs go to the runner temp dir and the artifact keeps 14 days; nothing is committed", () => {
  const uploads = allSteps.filter((step) => step.uses?.includes("upload-artifact"));
  expect(uploads).toHaveLength(2);
  for (const upload of uploads) {
    expect(upload.with?.["retention-days"]).toBe(14);
    expect(upload.with?.["if-no-files-found"]).toBe("error");
    expect(String(upload.with?.name)).toMatch(
      /^\$\{\{ inputs\.game \}\}-\$\{\{ inputs\.variant \}\}-apk-\$\{\{ env\.short_sha \}\}$/,
    );
    expect(String(upload.with?.path)).toContain("runner.temp");
  }
  for (const command of commands) {
    expect(command).not.toMatch(/\bgit\s+(add|commit|push|tag|stash)\b/);
    expect(command).not.toMatch(/\bgh\s+(release|pr|api)\b/);
    expect(command).not.toMatch(/GITHUB_WORKSPACE/);
  }
  expect(raw).not.toMatch(/softprops\/action-gh-release|gh release|contents:\s*write/);
  expect(raw).not.toContain("git-auto-commit");
});

test("parseBadging reads the package line of aapt2 and falls back to unknown", () => {
  const line =
    "package: name='app.w3dev.solitaire' versionCode='7' versionName='1.2' compileSdkVersion='36'";
  expect(parseBadging(`${line}\nsdkVersion:'24'`)).toEqual({
    packageName: "app.w3dev.solitaire",
    versionCode: "7",
    versionName: "1.2",
  });
  expect(parseBadging("")).toEqual({
    packageName: "unknown",
    versionCode: "unknown",
    versionName: "unknown",
  });
});

test("the metadata lists APKs and App Bundles with a SHA-256, and only an APK has a package line", () => {
  expect(artifactNames(["b.aab", "a.apk", "metadata.txt", "c.apk.sig"])).toEqual([
    "a.apk",
    "b.aab",
  ]);
  const bytes = new TextEncoder().encode("bundle");
  const lines = describeArtifact("game-release.aab", bytes, null);
  expect(lines[0]).toBe("aab: game-release.aab");
  expect(lines).toContain("  size_bytes: 6");
  expect(lines.some((line) => /^ {2}sha256: [0-9a-f]{64}$/.test(line))).toBe(true);
  expect(lines.some((line) => line.includes("package:"))).toBe(false);
  const apk = describeArtifact("game-release.apk", bytes, {
    packageName: "com.example",
    versionCode: "1",
    versionName: "1.0.0",
  });
  expect(apk[0]).toBe("apk: game-release.apk");
  expect(apk).toContain("  package: com.example");
});

test("the Capacitor missing-secrets error names the per-game environment, not repository secrets", () => {
  const decode = workflow.jobs.capacitor?.steps.find(
    (step) => step.name === "Decode release keystore",
  );
  expect(decode?.run).toContain("games-<game>-release");
  expect(decode?.run).not.toContain("repository secrets");
});
