import { existsSync } from "node:fs";
import { parseEnvironment } from "./config";
import { type GameRegistration, isWebGame, webEngineMessage } from "./registry";
import { appDirectory, flag, run } from "./toolchain";
import { generateXcodeProject } from "./xcodegen";

/**
 * Build-time settings a game reads with `String.fromEnvironment`, forwarded
 * from the shell as `--dart-define` pairs only when they are set. Without
 * them a Ludo build has online play and the store switched off (no API base
 * URL, no RevenueCat key) and uses no real ad units. Empty values are skipped.
 */
const SHARED_GAME_ENV_DART_DEFINES: readonly string[] = ["GAMES_API_BASE_URL"];

const BOOLEAN_DART_DEFINES = [
  "LUDO_ANALYTICS_DEBUG",
  "LUDO_FIREBASE_LOG_PURCHASE",
  "LUDO_META_LOG_PURCHASE",
] as const;

const GAME_ENV_DART_DEFINES: Readonly<Record<string, readonly string[]>> = {
  ludo: [
    "LUDO_API_BASE_URL",
    "REVENUECAT_API_KEY",
    "LUDO_ADMOB_COIN_AD_UNIT_ID",
    "LUDO_ADMOB_DIAMOND_AD_UNIT_ID",
    "LUDO_META_APP_ID",
    "LUDO_META_CLIENT_TOKEN",
    // Analytics switches (task 30). All three are Dart `bool.fromEnvironment`
    // values, so only the exact strings true/false are meaningful.
    ...BOOLEAN_DART_DEFINES,
  ],
};

/**
 * Forwarded names whose values must never appear in logs. `execFileSync`
 * puts the whole command line (including every `--dart-define` value) in the
 * message of the error it throws, and the CLI prints that message, so a failed
 * build would otherwise echo these values.
 */
const SECRET_ENV_NAMES: readonly string[] = ["REVENUECAT_API_KEY", "LUDO_META_CLIENT_TOKEN"];

export function redactSecrets(text: string, env: NodeJS.ProcessEnv = process.env): string {
  return SECRET_ENV_NAMES.reduce((out, name) => {
    const value = env[name];
    return value && value.length >= 4 ? out.split(value).join(`<${name} redacted>`) : out;
  }, text);
}

/**
 * Same as `run`, but a failure's message and stack are redacted before it
 * propagates. Used by every command that forwards secret dart-defines
 * (`games:build` and `games:run`).
 */
export function runRedacted(
  command: string,
  args: string[],
  cwd?: string,
  execute: (command: string, args: string[], cwd?: string) => void = run,
  env: NodeJS.ProcessEnv = process.env,
): void {
  try {
    execute(command, args, cwd);
  } catch (error) {
    if (error instanceof Error) {
      error.message = redactSecrets(error.message, env);
      if (error.stack) error.stack = redactSecrets(error.stack, env);
    }
    throw error;
  }
}

export function gameDartDefines(
  game: GameRegistration,
  env: NodeJS.ProcessEnv = process.env,
): string[] {
  const names = [...SHARED_GAME_ENV_DART_DEFINES, ...(GAME_ENV_DART_DEFINES[game.id] ?? [])];
  return names.flatMap((name) => {
    const value = env[name];
    if (!value) return [];
    if ((BOOLEAN_DART_DEFINES as readonly string[]).includes(name) && !/^(true|false)$/.test(value))
      throw new Error(`${name} must be 'true' or 'false' (got '${value}').`);
    return ["--dart-define", `${name}=${value}`];
  });
}

function notRun(reason: string): void {
  console.log(`NOT RUN: ${reason}`);
  process.exitCode = 2;
}

function missingEnvironment(names: readonly string[]): string[] {
  return names.filter((name) => !process.env[name]);
}

export function productionIdentityErrors(
  game: GameRegistration,
  platform: "android" | "ios",
): string[] {
  const errors: string[] = [];
  const id =
    platform === "android" ? game.identity.androidApplicationId : game.identity.iosBundleId;
  if (!id || id.endsWith(game.identity.debugSuffix)) errors.push(`${platform} production ID`);
  if (!game.release.version || game.release.buildNumber < 1)
    errors.push(`${platform} version and build number`);
  return errors;
}

function requireAndroidReleaseCredentials(): string[] {
  const missing = missingEnvironment([
    "ANDROID_KEYSTORE_PATH",
    "ANDROID_KEY_ALIAS",
    "ANDROID_KEY_PASSWORD",
    "ANDROID_STORE_PASSWORD",
  ]);
  if (process.env.ANDROID_KEYSTORE_PATH && !existsSync(process.env.ANDROID_KEYSTORE_PATH))
    missing.push("ANDROID_KEYSTORE_PATH(file)");
  return missing;
}

function requireIosReleaseCredentials(): string[] {
  const missing = missingEnvironment(["IOS_DISTRIBUTION_TEAM", "IOS_EXPORT_OPTIONS_PLIST"]);
  if (process.env.IOS_EXPORT_OPTIONS_PLIST && !existsSync(process.env.IOS_EXPORT_OPTIONS_PLIST))
    missing.push("IOS_EXPORT_OPTIONS_PLIST(file)");
  return missing;
}

/**
 * `--build-number N` (or GAME_BUILD_NUMBER) overrides the pubspec build number
 * (the Android version code). Play rejects an upload whose version code is not
 * above every earlier one, so CI passes an increasing value. Returns the
 * `flutter build` arguments, or none when unset.
 */
export function buildNumberArgs(value: string | undefined): string[] {
  if (value === undefined || value === "") return [];
  if (!/^\d+$/.test(value) || !Number.isSafeInteger(Number(value)) || Number(value) < 1)
    throw new Error(`Invalid build number '${value}': use a positive integer.`);
  return ["--build-number", String(Number(value))];
}

export function runAndroidBuild(
  game: GameRegistration,
  mode: string,
  environment: string,
  execute: (command: string, args: string[], cwd?: string) => void = run,
  env: NodeJS.ProcessEnv = process.env,
  buildNumberFlag?: string,
): void {
  const buildNumber = buildNumberFlag ?? env.GAME_BUILD_NUMBER;
  if (mode === "aab") {
    const missing = requireAndroidReleaseCredentials();
    if (missing.length > 0) {
      notRun(`Android app bundle signing is unavailable: missing ${missing.join(", ")}.`);
      return;
    }
    execute(
      "flutter",
      [
        "build",
        "appbundle",
        "--release",
        "--android-project-arg",
        `gameEnvironment=${environment}`,
        "--dart-define",
        `GAME_ENVIRONMENT=${environment}`,
        "--dart-define",
        `APP_VERSION=${game.release.version}`,
        ...buildNumberArgs(buildNumber),
        ...gameDartDefines(game, env),
      ],
      appDirectory(game),
    );
    return;
  }
  if (mode !== "debug" && mode !== "release")
    throw new Error(`Unsupported Android build mode: ${mode}`);
  const productionRelease = mode === "release" && environment === "production";
  if (productionRelease) {
    // Same keystore guard as the AAB path: fail fast with NOT RUN, not late inside Gradle.
    const missing = requireAndroidReleaseCredentials();
    if (missing.length > 0) {
      notRun(`Android release APK signing is unavailable: missing ${missing.join(", ")}.`);
      return;
    }
  }
  execute(
    "flutter",
    [
      "build",
      "apk",
      `--${mode}`,
      // Production release APKs are measured per ABI (the arm64 size budget), like store delivery.
      ...(productionRelease ? ["--split-per-abi"] : []),
      "--android-project-arg",
      `gameEnvironment=${environment}`,
      "--dart-define",
      `GAME_ENVIRONMENT=${environment}`,
      "--dart-define",
      `APP_VERSION=${game.release.version}`,
      ...buildNumberArgs(buildNumber),
      ...gameDartDefines(game, env),
    ],
    appDirectory(game),
  );
}

function buildAndroid(
  game: GameRegistration,
  mode: string,
  environment: string,
  buildNumber: string | undefined,
): void {
  runAndroidBuild(game, mode, environment, runRedacted, process.env, buildNumber);
}

function buildIos(game: GameRegistration, mode: string, environment: string): void {
  if (process.platform !== "darwin") {
    notRun("iOS builds require macOS and Xcode.");
    return;
  }
  if (environment === "staging") {
    notRun(
      "staging iOS artifacts require an isolated Xcode configuration and are not implemented.",
    );
    return;
  }
  if (mode === "unsigned") {
    generateXcodeProject(appDirectory(game), game.identity.iosBundleId);
    run(
      "flutter",
      [
        "build",
        "ios",
        "--debug",
        "--no-codesign",
        "--dart-define",
        `GAME_ENVIRONMENT=${environment}`,
        "--dart-define",
        `APP_VERSION=${game.release.version}`,
      ],
      appDirectory(game),
    );
    return;
  }
  if (mode === "profile") {
    if (!process.env.IOS_DEVELOPMENT_TEAM) {
      notRun("profile iOS builds require IOS_DEVELOPMENT_TEAM for local development signing.");
      return;
    }
    generateXcodeProject(appDirectory(game), game.identity.iosBundleId);
    run(
      "flutter",
      [
        "build",
        "ios",
        "--profile",
        "--dart-define",
        `GAME_ENVIRONMENT=${environment}`,
        "--dart-define",
        `APP_VERSION=${game.release.version}`,
      ],
      appDirectory(game),
    );
    return;
  }
  if (mode === "archive" || mode === "ipa") {
    const missing = requireIosReleaseCredentials();
    if (missing.length > 0) {
      notRun(`iOS distribution signing is unavailable: missing ${missing.join(", ")}.`);
      return;
    }
    generateXcodeProject(appDirectory(game), game.identity.iosBundleId);
    run(
      "flutter",
      [
        "build",
        "ipa",
        "--release",
        "--export-options-plist",
        process.env.IOS_EXPORT_OPTIONS_PLIST as string,
        "--dart-define",
        `GAME_ENVIRONMENT=${environment}`,
        "--dart-define",
        `APP_VERSION=${game.release.version}`,
      ],
      appDirectory(game),
    );
    return;
  }
  throw new Error(`Unsupported iOS build mode: ${mode}`);
}

export function buildGame(args: string[], game: GameRegistration): void {
  if (isWebGame(game)) {
    console.log(webEngineMessage(game));
    return;
  }
  const platform = flag(args, "--platform") ?? "android";
  const mode = flag(args, "--mode") ?? "debug";
  const environment = parseEnvironment(flag(args, "--environment") ?? "debug");
  if (platform !== "android" && platform !== "ios")
    throw new Error(`Unsupported build platform: ${platform}`);
  if (environment === "staging" && platform === "ios") {
    notRun(
      "staging iOS artifacts require an isolated Xcode configuration and are not implemented.",
    );
    return;
  }
  if (environment === "production") {
    if (
      !(platform === "android"
        ? mode === "aab" || mode === "release"
        : mode === "archive" || mode === "ipa")
    ) {
      notRun("production builds use Android --mode aab or release, or iOS --mode archive/ipa.");
      return;
    }
    const identityErrors = productionIdentityErrors(game, platform);
    if (identityErrors.length > 0) {
      notRun(`production artifacts require ${identityErrors.join(", ")}.`);
      return;
    }
  }
  if (platform === "android") buildAndroid(game, mode, environment, flag(args, "--build-number"));
  else if (platform === "ios") buildIos(game, mode, environment);
}
