import { expect, test } from "bun:test";
import { readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { affectedForFiles, detectAffected } from "./affected";
import { classifyPhysicalDevice, deviceRunArguments } from "./cli";
import {
  buildNumberArgs,
  gameDartDefines,
  productionIdentityErrors,
  redactSecrets,
  runAndroidBuild,
  runRedacted,
} from "./cli-build";
import {
  activeIdForEnvironment,
  validateAndroidManifestFeatures,
  validateGameConfigs,
} from "./config";
import { validateContent } from "./content";
import { validatePubspecRelease } from "./metadata";
import { flutterGames, GAME_REGISTRY, validateGameRegistry } from "./registry";
import { appDirectory } from "./toolchain";

test("registry keeps seven independent app identities", () => {
  expect(validateGameRegistry()).toEqual([]);
});

test("game builds forward shared and game-specific build-time settings when set", () => {
  const ludo = GAME_REGISTRY.find((game) => game.id === "ludo");
  const other = GAME_REGISTRY.find((game) => game.id !== "ludo");
  expect(ludo).toBeDefined();
  expect(other).toBeDefined();
  if (!ludo || !other) return;
  expect(gameDartDefines(ludo, {})).toEqual([]);
  expect(
    gameDartDefines(ludo, {
      GAMES_API_BASE_URL: "https://games.example.test",
      LUDO_API_BASE_URL: "https://api.example.test",
      REVENUECAT_API_KEY: "",
      UNRELATED_SECRET: "never-forwarded",
    }),
  ).toEqual([
    "--dart-define",
    "GAMES_API_BASE_URL=https://games.example.test",
    "--dart-define",
    "LUDO_API_BASE_URL=https://api.example.test",
  ]);
  expect(
    gameDartDefines(other, {
      GAMES_API_BASE_URL: "https://games.example.test",
      LUDO_API_BASE_URL: "https://api.example.test",
    }),
  ).toEqual(["--dart-define", "GAMES_API_BASE_URL=https://games.example.test"]);
  const calls: string[][] = [];
  runAndroidBuild(
    ludo,
    "debug",
    "staging",
    (_command, args) => {
      calls.push(args);
    },
    { GAMES_API_BASE_URL: "https://games.example.test" },
  );
  expect(calls[0]).toContain("GAMES_API_BASE_URL=https://games.example.test");
  expect(calls[0]).toContain("GAME_ENVIRONMENT=staging");
});

test("ludo forwards the Meta ids as dart-defines only when set, and no other game does", () => {
  const ludo = GAME_REGISTRY.find((game) => game.id === "ludo");
  const other = GAME_REGISTRY.find((game) => game.id !== "ludo");
  expect(ludo).toBeDefined();
  expect(other).toBeDefined();
  if (!ludo || !other) return;
  expect(gameDartDefines(ludo, { LUDO_META_APP_ID: "", LUDO_META_CLIENT_TOKEN: "" })).toEqual([]);
  expect(
    gameDartDefines(ludo, {
      LUDO_META_APP_ID: "1234567890",
      LUDO_META_CLIENT_TOKEN: "client-token-value",
    }),
  ).toEqual([
    "--dart-define",
    "LUDO_META_APP_ID=1234567890",
    "--dart-define",
    "LUDO_META_CLIENT_TOKEN=client-token-value",
  ]);
  expect(gameDartDefines(ludo, { LUDO_META_APP_ID: "1234567890" })).toEqual([
    "--dart-define",
    "LUDO_META_APP_ID=1234567890",
  ]);
  expect(
    gameDartDefines(other, {
      LUDO_META_APP_ID: "1234567890",
      LUDO_META_CLIENT_TOKEN: "client-token-value",
    }),
  ).toEqual([]);
  const calls: string[][] = [];
  runAndroidBuild(
    ludo,
    "debug",
    "debug",
    (_command, args) => {
      calls.push(args);
    },
    { LUDO_META_APP_ID: "1234567890", LUDO_META_CLIENT_TOKEN: "client-token-value" },
  );
  expect(calls[0]).toContain("LUDO_META_APP_ID=1234567890");
  expect(calls[0]).toContain("LUDO_META_CLIENT_TOKEN=client-token-value");
});

test("failure text hides the client token and the RevenueCat key", () => {
  const env = {
    LUDO_META_CLIENT_TOKEN: "client-token-value",
    REVENUECAT_API_KEY: "goog_secretkey",
  };
  const message =
    "Command failed: flutter build --dart-define LUDO_META_CLIENT_TOKEN=client-token-value --dart-define REVENUECAT_API_KEY=goog_secretkey";
  const redacted = redactSecrets(message, env);
  expect(redacted).not.toContain("client-token-value");
  expect(redacted).not.toContain("goog_secretkey");
  expect(redacted).toContain("flutter build");
  expect(redactSecrets(message, {})).toBe(message);
});

test("ludo forwards the analytics switches as dart-defines only when set, and no other game does", () => {
  const ludo = GAME_REGISTRY.find((game) => game.id === "ludo");
  const other = GAME_REGISTRY.find((game) => game.id !== "ludo");
  if (!ludo || !other) throw new Error("registry is missing ludo or another game");
  const env = {
    LUDO_ANALYTICS_DEBUG: "true",
    LUDO_FIREBASE_LOG_PURCHASE: "false",
    LUDO_META_LOG_PURCHASE: "true",
  };
  expect(gameDartDefines(ludo, {})).toEqual([]);
  expect(gameDartDefines(ludo, env)).toEqual([
    "--dart-define",
    "LUDO_ANALYTICS_DEBUG=true",
    "--dart-define",
    "LUDO_FIREBASE_LOG_PURCHASE=false",
    "--dart-define",
    "LUDO_META_LOG_PURCHASE=true",
  ]);
  expect(gameDartDefines(other, env)).toEqual([]);
  // bool.fromEnvironment only understands true/false: anything else would be
  // silently ignored, so it is refused.
  expect(() => gameDartDefines(ludo, { LUDO_ANALYTICS_DEBUG: "1" })).toThrow(
    "LUDO_ANALYTICS_DEBUG must be 'true' or 'false'",
  );
  const calls: string[][] = [];
  runAndroidBuild(
    ludo,
    "debug",
    "debug",
    (_command, args) => {
      calls.push(args);
    },
    env,
  );
  expect(calls[0]).toContain("LUDO_ANALYTICS_DEBUG=true");
  expect(calls[0]).toContain("LUDO_META_LOG_PURCHASE=true");
});

test("the physical-device run path forwards LUDO_ANALYTICS_DEBUG and the other ludo settings", () => {
  const ludo = GAME_REGISTRY.find((game) => game.id === "ludo");
  if (!ludo) throw new Error("registry is missing ludo");
  const args = deviceRunArguments(ludo, "debug", "R5CT123", "debug", {
    LUDO_ANALYTICS_DEBUG: "true",
    LUDO_META_APP_ID: "1234567890",
  });
  expect(args.slice(0, 4)).toEqual(["run", "--debug", "--device-id", "R5CT123"]);
  expect(args).toContain("GAME_ENVIRONMENT=debug");
  expect(args).toContain("LUDO_ANALYTICS_DEBUG=true");
  expect(args).toContain("LUDO_META_APP_ID=1234567890");
  expect(deviceRunArguments(ludo, "debug", "R5CT123", "debug", {})).not.toContain(
    "LUDO_ANALYTICS_DEBUG=true",
  );
});

test("a failing games:run or games:build command never echoes a secret", () => {
  const env = {
    LUDO_META_CLIENT_TOKEN: "client-token-value",
    REVENUECAT_API_KEY: "goog_secretkey",
  };
  const failing = () => {
    throw new Error(
      "Command failed: flutter run --dart-define LUDO_META_CLIENT_TOKEN=client-token-value --dart-define REVENUECAT_API_KEY=goog_secretkey",
    );
  };
  let caught: unknown;
  try {
    runRedacted("flutter", ["run"], undefined, failing, env);
  } catch (error) {
    caught = error;
  }
  expect(caught).toBeInstanceOf(Error);
  const error = caught as Error;
  expect(error.message).not.toContain("client-token-value");
  expect(error.message).not.toContain("goog_secretkey");
  expect(error.stack ?? "").not.toContain("client-token-value");
  expect(error.message).toContain("<LUDO_META_CLIENT_TOKEN redacted>");
});

test("generated app configs and native identities match the registry", () => {
  expect(validateGameConfigs()).toEqual([]);
});

test("content fixtures contain no blocked customer data", () => {
  expect(validateContent()).toEqual([]);
});

test("invalid affected base forces a full matrix", () => {
  const result = detectAffected("refs/heads/this-base-does-not-exist");
  expect(result.fallback).toBe(true);
  expect(result.apps).toHaveLength(6);
});

test("deleted and renamed app paths remain attributable", () => {
  const deleted = affectedForFiles(["apps-native/games/merge_relay/lib/main.dart"]);
  expect(deleted.apps).toEqual(["merge_relay"]);
  expect(deleted.fallback).toBe(false);

  const renamed = affectedForFiles([
    "apps-native/games/merge_relay/lib/main.dart",
    "apps-native/games/pocket_biome/lib/main.dart",
  ]);
  expect(renamed.apps).toEqual(["merge_relay", "pocket_biome"]);
});

test("unknown gaming paths force the conservative full matrix", () => {
  const result = affectedForFiles(["apps-native/games/README.md"]);
  expect(result.fallback).toBe(true);
  expect(result.apps).toHaveLength(6);
});

test("physical device detection accepts only real iOS and Android targets", () => {
  expect(
    classifyPhysicalDevice(
      [{ id: "android", targetPlatform: "android-arm64", emulator: false }],
      "android",
    ),
  ).toBe("physical");
  expect(
    classifyPhysicalDevice([{ id: "ios", targetPlatform: "ios", emulator: false }], "ios"),
  ).toBe("physical");
  expect(
    classifyPhysicalDevice([{ id: "sim", targetPlatform: "ios-simulator", emulator: true }], "sim"),
  ).toBe("emulator");
  expect(
    classifyPhysicalDevice(
      [{ id: "chrome", targetPlatform: "web-javascript", emulator: false }],
      "chrome",
    ),
  ).toBe("unsupported");
  expect(classifyPhysicalDevice([], "missing")).toBe("missing");
});

test("Android artifact readiness does not depend on Apple publication metadata", () => {
  const game = flutterGames()[0];
  expect(game.identity.registrationStatus).toBe("unverified");
  expect(game.release.publisher).toBeNull();
  expect(game.release.storeProductIds.ios).toBeNull();
  expect(game.release.storeProductIds.android).toBeNull();
  expect(productionIdentityErrors(game, "android")).toEqual([]);
});

test("environment arguments leave tracked app sources unchanged", () => {
  const originals = new Map(
    flutterGames().map((game) => [
      game.id,
      {
        config: readFileSync(join(appDirectory(game), "game.config.json"), "utf8"),
        gradle: readFileSync(join(appDirectory(game), "android/app/build.gradle.kts"), "utf8"),
      },
    ]),
  );
  const selected = flutterGames()[0];
  const calls: { command: string; args: string[]; cwd?: string }[] = [];
  runAndroidBuild(selected, "debug", "staging", (command, args, cwd) => {
    calls.push({ command, args, cwd });
  });
  expect(calls).toHaveLength(1);
  expect(calls[0]?.args).toContain("gameEnvironment=staging");
  expect(calls[0]?.args).toContain("GAME_ENVIRONMENT=staging");
  expect(() =>
    runAndroidBuild(selected, "release", "staging", () => {
      throw new Error("fixture build interruption");
    }),
  ).toThrow("fixture build interruption");
  for (const game of flutterGames()) {
    const original = originals.get(game.id);
    expect(original).toBeDefined();
    if (!original) continue;
    expect(readFileSync(join(appDirectory(game), "game.config.json"), "utf8")).toBe(
      original.config,
    );
    expect(readFileSync(join(appDirectory(game), "android/app/build.gradle.kts"), "utf8")).toBe(
      original.gradle,
    );
  }
  expect(activeIdForEnvironment(selected, "debug")).toBe("app.w3dev.mergerelay.debug");
  expect(activeIdForEnvironment(selected, "staging")).toBe("app.w3dev.mergerelay.staging");
  expect(activeIdForEnvironment(selected, "production")).toBe("app.w3dev.mergerelay");
});

test("all native Android projects declare immutable environment branches", () => {
  for (const game of flutterGames()) {
    const source = readFileSync(join(appDirectory(game), "android/app/build.gradle.kts"), "utf8");
    expect(source).toContain('setOf("debug", "staging", "production")');
    expect(source).toContain('applicationIdSuffix = ".staging"');
    expect(source).toContain('signingConfig = signingConfigs.getByName("debug")');
  }
});

test("camera hardware features stay optional and isolated to SnapQuest", () => {
  const snapManifest = readFileSync(
    join(appDirectory(flutterGames()[4]), "android/app/src/main/AndroidManifest.xml"),
    "utf8",
  );
  expect(validateAndroidManifestFeatures(snapManifest, "snapquest", true)).toEqual([]);
  expect(
    validateAndroidManifestFeatures(
      '<manifest><uses-feature android:name="android.hardware.camera" android:required="true" /></manifest>',
      "fixture",
      true,
    ),
  ).toHaveLength(3);
  expect(validateAndroidManifestFeatures("<manifest />", "fixture", false)).toEqual([]);
});

const ANDROID_SIGNING_VARIABLES = [
  "ANDROID_KEYSTORE_PATH",
  "ANDROID_KEY_ALIAS",
  "ANDROID_KEY_PASSWORD",
  "ANDROID_STORE_PASSWORD",
] as const;

function withAndroidSigning(values: Record<string, string> | null, body: () => void): void {
  const saved = new Map<string, string | undefined>(
    ANDROID_SIGNING_VARIABLES.map((name) => [name, process.env[name]]),
  );
  const savedExitCode = process.exitCode;
  for (const name of ANDROID_SIGNING_VARIABLES) delete process.env[name];
  if (values) Object.assign(process.env, values);
  try {
    body();
  } finally {
    for (const [name, value] of saved) {
      if (value === undefined) delete process.env[name];
      else process.env[name] = value;
    }
    process.exitCode = savedExitCode ?? 0;
  }
}

test("production release APK is refused without the AAB keystore guard inputs", () => {
  const calls: string[][] = [];
  withAndroidSigning(null, () => {
    runAndroidBuild(flutterGames()[0], "release", "production", (_command, args) => {
      calls.push(args);
    });
    expect(process.exitCode).toBe(2);
  });
  expect(calls).toEqual([]);
});

test("production release APK builds per ABI once the signing inputs exist", () => {
  const keystore = join(tmpdir(), `games-cli-keystore-${process.pid}.jks`);
  writeFileSync(keystore, "not a real keystore; only its existence is checked");
  const calls: string[][] = [];
  try {
    withAndroidSigning(
      {
        ANDROID_KEYSTORE_PATH: keystore,
        ANDROID_KEY_ALIAS: "fixture",
        ANDROID_KEY_PASSWORD: "fixture",
        ANDROID_STORE_PASSWORD: "fixture",
      },
      () => {
        runAndroidBuild(flutterGames()[0], "release", "production", (_command, args) => {
          calls.push(args);
        });
      },
    );
  } finally {
    rmSync(keystore, { force: true });
  }
  expect(calls).toHaveLength(1);
  expect(calls[0]).toEqual(
    expect.arrayContaining([
      "apk",
      "--release",
      "--split-per-abi",
      "gameEnvironment=production",
      "GAME_ENVIRONMENT=production",
    ]),
  );
});

test("non-production release and debug APK builds are unchanged and need no keystore", () => {
  const calls: string[][] = [];
  withAndroidSigning(null, () => {
    runAndroidBuild(flutterGames()[0], "release", "staging", (_command, args) => {
      calls.push(args);
    });
    runAndroidBuild(flutterGames()[0], "debug", "debug", (_command, args) => {
      calls.push(args);
    });
    expect(process.exitCode).not.toBe(2);
  });
  expect(calls).toHaveLength(2);
  for (const args of calls) expect(args).not.toContain("--split-per-abi");
});

test("games:build accepts production Android --mode release and reports the keystore guard", () => {
  const env: Record<string, string | undefined> = { ...process.env };
  for (const name of ANDROID_SIGNING_VARIABLES) delete env[name];
  const result = Bun.spawnSync(
    [
      "bun",
      "scripts/games/cli.ts",
      "build",
      "--app",
      "merge_relay",
      "--platform",
      "android",
      "--mode",
      "release",
      "--environment",
      "production",
    ],
    { env },
  );
  const output = result.stdout.toString();
  expect(output).toContain("Android release APK signing is unavailable");
  expect(output).not.toContain("production builds use");
  expect(result.exitCode).toBe(2);
});

test("a build number override reaches flutter build and is validated", () => {
  const ludo = GAME_REGISTRY.find((game) => game.id === "ludo");
  expect(ludo).toBeDefined();
  if (!ludo) return;
  expect(buildNumberArgs(undefined)).toEqual([]);
  expect(buildNumberArgs("")).toEqual([]);
  expect(buildNumberArgs("12")).toEqual(["--build-number", "12"]);
  expect(() => buildNumberArgs("0")).toThrow("Invalid build number");
  expect(() => buildNumberArgs("1.5")).toThrow("Invalid build number");
  const calls: string[][] = [];
  const record = (_command: string, args: string[]) => {
    calls.push(args);
  };
  runAndroidBuild(ludo, "debug", "debug", record, {}, undefined);
  runAndroidBuild(ludo, "debug", "debug", record, { GAME_BUILD_NUMBER: "9" });
  runAndroidBuild(ludo, "debug", "debug", record, { GAME_BUILD_NUMBER: "9" }, "11");
  expect(calls[0]).not.toContain("--build-number");
  expect(calls[1]).toEqual(expect.arrayContaining(["--build-number", "9"]));
  expect(calls[2]).toEqual(expect.arrayContaining(["--build-number", "11"]));
});

test("ludo registry release matches the pubspec build number", () => {
  const ludo = GAME_REGISTRY.find((game) => game.id === "ludo");
  expect(ludo).toBeDefined();
  if (!ludo) return;
  const pubspec = readFileSync(join(appDirectory(ludo), "pubspec.yaml"), "utf8");
  expect(validatePubspecRelease(pubspec, ludo.release.version, ludo.release.buildNumber)).toEqual(
    [],
  );
});
