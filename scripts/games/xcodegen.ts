import { execFileSync } from "node:child_process";
import { existsSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { flutterGames, type GAME_REGISTRY, isWebGame, webEngineMessage } from "./registry";
import { appDirectory } from "./toolchain";

export interface ProjectSpecOptions {
  /**
   * Add a `RunnerUITests` UI-testing bundle (Patrol's iOS runner, see
   * docs-internal/gaming/ludo-patrol.md). Only games that ship an
   * `ios/RunnerUITests` source directory opt in; see [writeProjectSpec].
   */
  uiTests?: boolean;
}

export function projectSpec(
  bundleId: string,
  deploymentTarget = "15.0",
  options: ProjectSpecOptions = {},
): string {
  const uiTests = options.uiTests === true;
  const uiTestsTarget = uiTests
    ? `  RunnerUITests:
    type: bundle.ui-testing
    platform: iOS
    deploymentTarget: "${deploymentTarget}"
    sources:
      - path: RunnerUITests
    dependencies:
      - target: Runner
    settings:
      base:
        GENERATE_INFOPLIST_FILE: YES
        PRODUCT_BUNDLE_IDENTIFIER: ${bundleId}.uitests
        TEST_TARGET_NAME: Runner
`
    : "";
  const uiTestsBuildTarget = uiTests ? "\n        RunnerUITests: [test]" : "";
  const uiTestsTestTarget = uiTests ? "\n        - RunnerUITests" : "";
  // Firebase Auth needs the keychain, which an unsigned simulator binary cannot
  // use (`firebase_auth/keychain-error`). Games with Patrol tests are built and
  // run on a simulator, so sign those ad hoc ("Sign to Run Locally") there.
  const simulatorAdHocSigning = options.uiTests
    ? `
          "CODE_SIGNING_ALLOWED[sdk=iphonesimulator*]": YES
          "CODE_SIGN_IDENTITY[sdk=iphonesimulator*]": "-"`
    : "";
  const localDevelopmentTeam = process.env.IOS_DEVELOPMENT_TEAM?.trim();
  const distributionTeam = process.env.IOS_DISTRIBUTION_TEAM?.trim();
  const localSigningSettings = localDevelopmentTeam
    ? `          CODE_SIGN_STYLE: Automatic
          CODE_SIGN_IDENTITY: "Apple Development"
          DEVELOPMENT_TEAM: ${localDevelopmentTeam}`
    : `          CODE_SIGNING_ALLOWED: NO${simulatorAdHocSigning}`;
  const distributionSigningSettings = distributionTeam
    ? `          CODE_SIGN_STYLE: Manual
          CODE_SIGN_IDENTITY: "Apple Distribution"
          DEVELOPMENT_TEAM: ${distributionTeam}`
    : "          CODE_SIGNING_ALLOWED: NO";

  return `name: Runner
options:
  bundleIdPrefix: app.w3dev
  deploymentTarget:
    iOS: "${deploymentTarget}"
  createIntermediateGroups: true
configs:
  Debug: debug
  Release: release
  Profile: release
settings:
  base:
    CLANG_ENABLE_MODULES: YES
    ENABLE_BITCODE: NO
    IPHONEOS_DEPLOYMENT_TARGET: "${deploymentTarget}"
    SWIFT_VERSION: "5.0"
targets:
  Runner:
    type: application
    platform: iOS
    deploymentTarget: "${deploymentTarget}"
    sources:
      - path: Runner/AppDelegate.swift
      - path: Runner/SceneDelegate.swift
      - path: Runner/GeneratedPluginRegistrant.m
      - path: Runner/Assets.xcassets
        buildPhase: resources
      - path: Runner/Base.lproj/LaunchScreen.storyboard
        buildPhase: resources
      - path: Runner/Base.lproj/Main.storyboard
        buildPhase: resources
      - path: Runner/GoogleService-Info.plist
        buildPhase: resources
        optional: true
    configFiles:
      Debug: Flutter/Debug.xcconfig
      Release: Flutter/Release.xcconfig
      Profile: Flutter/Release.xcconfig
    settings:
      base:
        ASSETCATALOG_COMPILER_APPICON_NAME: AppIcon
        CURRENT_PROJECT_VERSION: "$(FLUTTER_BUILD_NUMBER)"
        INFOPLIST_FILE: Runner/Info.plist
        LD_RUNPATH_SEARCH_PATHS:
          - "$(inherited)"
          - "@executable_path/Frameworks"
        PRODUCT_BUNDLE_IDENTIFIER: ${bundleId}
        PRODUCT_NAME: "$(TARGET_NAME)"
        SWIFT_OBJC_BRIDGING_HEADER: Runner/Runner-Bridging-Header.h
        VERSIONING_SYSTEM: apple-generic
      configs:
        Debug:
          PRODUCT_BUNDLE_IDENTIFIER: ${bundleId}.debug
${localSigningSettings}
        Release:
          PRODUCT_BUNDLE_IDENTIFIER: ${bundleId}
${distributionSigningSettings}
        Profile:
          PRODUCT_BUNDLE_IDENTIFIER: ${bundleId}.debug
${localSigningSettings}
    preBuildScripts:
      - name: Run Flutter Build
        script: /bin/sh "$FLUTTER_ROOT/packages/flutter_tools/bin/xcode_backend.sh" build
        basedOnDependencyAnalysis: false
    postBuildScripts:
      - name: Embed Flutter Frameworks
        script: /bin/sh "$FLUTTER_ROOT/packages/flutter_tools/bin/xcode_backend.sh" embed_and_thin
        basedOnDependencyAnalysis: false
  RunnerTests:
    type: bundle.unit-test
    platform: iOS
    deploymentTarget: "${deploymentTarget}"
    sources:
      - path: RunnerTests
    dependencies:
      - target: Runner
    settings:
      base:
        GENERATE_INFOPLIST_FILE: YES
        PRODUCT_BUNDLE_IDENTIFIER: ${bundleId}.tests
        TEST_HOST: "$(BUILT_PRODUCTS_DIR)/Runner.app/$(BUNDLE_EXECUTABLE_FOLDER_PATH)/Runner"
${uiTestsTarget}schemes:
  Runner:
    build:
      targets:
        Runner: all
        RunnerTests: [test]${uiTestsBuildTarget}
    run:
      config: Debug
      customLLDBInitFile: "$(SRCROOT)/Flutter/ephemeral/flutter_lldbinit"
    test:
      config: Debug
      customLLDBInitFile: "$(SRCROOT)/Flutter/ephemeral/flutter_lldbinit"
      targets:
        - RunnerTests${uiTestsTestTarget}
    profile:
      config: Profile
    analyze:
      config: Debug
    archive:
      config: Release
`;
}

export function writeProjectSpec(root: string, bundleId: string, deploymentTarget = "15.0"): void {
  const uiTests = existsSync(join(root, "ios/RunnerUITests"));
  writeFileSync(
    join(root, "ios/project.yml"),
    projectSpec(bundleId, deploymentTarget, { uiTests }),
  );
}

export function generateXcodeProject(
  root: string,
  bundleId: string,
  deploymentTarget = "15.0",
): void {
  writeProjectSpec(root, bundleId, deploymentTarget);
  execFileSync("xcodegen", ["generate", "--spec", "ios/project.yml", "--project", "ios"], {
    cwd: root,
    stdio: "inherit",
  });
}

export function generateXcodeProjects(selected?: (typeof GAME_REGISTRY)[number]): void {
  if (selected && isWebGame(selected)) {
    console.log(`SKIP ${webEngineMessage(selected)}`);
    return;
  }
  const games = selected ? [selected] : flutterGames();
  for (const game of games) {
    const root = appDirectory(game);
    generateXcodeProject(root, game.identity.iosBundleId, "15.0");
  }
}

if (import.meta.main) generateXcodeProjects();
