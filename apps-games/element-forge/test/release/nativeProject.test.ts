import { execFileSync } from "node:child_process";
import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import config from "../../capacitor.config";
import { GAME_BACKGROUND, GAME_TITLE } from "../../src/brand";
import { APP_DIR, IOS_APP_DIR, plistValue, REPO_ROOT, read } from "./paths";

const PROJECT_YML = read(IOS_APP_DIR, "project.yml");
const INFO = read(IOS_APP_DIR, "App", "Info.plist");
const ANDROID = join(APP_DIR, "android");

describe("iOS project (XcodeGen, like chess)", () => {
  it("keeps every build setting in project.yml", () => {
    for (const line of [
      "PRODUCT_BUNDLE_IDENTIFIER: app.w3dev.elementforge",
      "DEVELOPMENT_TEAM: 54GU9HH6YU",
      "CODE_SIGN_STYLE: Automatic",
      'MARKETING_VERSION: "1.0.0"',
      'CURRENT_PROJECT_VERSION: "1"',
      "CODE_SIGN_ENTITLEMENTS: App/App.entitlements",
    ]) {
      expect(PROJECT_YML).toContain(line);
    }
    expect(existsSync(join(IOS_APP_DIR, "App.xcodeproj", "project.pbxproj"))).toBe(true);
    const pbxproj = read(IOS_APP_DIR, "App.xcodeproj", "project.pbxproj");
    expect(pbxproj).toContain("PRODUCT_BUNDLE_IDENTIFIER = app.w3dev.elementforge;");
    expect(pbxproj).toContain("MARKETING_VERSION = 1.0.0;");
    expect(pbxproj).toContain("PrivacyInfo.xcprivacy");
    expect(pbxproj).not.toMatch(/chess/i);
  });

  it("is portrait only on iPhone and names the app", () => {
    expect(INFO).toContain("UIInterfaceOrientationPortrait");
    expect(INFO).not.toContain("UIInterfaceOrientationLandscape");
    expect(plistValue(INFO, "CFBundleDisplayName")).toBe(GAME_TITLE);
    expect(plistValue(INFO, "ITSAppUsesNonExemptEncryption")).toBe("false");
    expect(plistValue(INFO, "CFBundleShortVersionString")).toBe("$(MARKETING_VERSION)");
    expect(plistValue(INFO, "CFBundleVersion")).toBe("$(CURRENT_PROJECT_VERSION)");
  });

  it("holds the Sign in with Apple entitlement and a placeholder Google URL scheme", () => {
    const entitlements = read(IOS_APP_DIR, "App", "App.entitlements");
    expect(entitlements).toContain("com.apple.developer.applesignin");
    expect(INFO).toContain("com.googleusercontent.apps.REPLACE_WITH_REVERSED_CLIENT_ID");
  });

  it("commits a Firebase plist template for this bundle and ignores the real file", () => {
    const template = read(IOS_APP_DIR, "App", "GoogleService-Info.plist.template");
    expect(plistValue(template, "BUNDLE_ID")).toBe("app.w3dev.elementforge");
    expect(template).toContain("YOUR_FIREBASE_API_KEY");
    expect(template).not.toMatch(/AIza|chess|w3dev-games/);
    const ignored = execFileSync(
      "git",
      ["check-ignore", "apps-games/element-forge/ios/App/App/GoogleService-Info.plist"],
      { cwd: REPO_ROOT, encoding: "utf8" },
    );
    expect(ignored.trim()).toContain("GoogleService-Info.plist");
  });

  it("declares the privacy manifest the listing promises: user id and gameplay content, no tracking", () => {
    const manifest = read(IOS_APP_DIR, "App", "PrivacyInfo.xcprivacy");
    const types = [...manifest.matchAll(/<string>(NSPrivacyCollectedDataType[A-Za-z]+)<\/string>/g)]
      .map((match) => match[1])
      .filter((name): name is string => name !== undefined && !name.includes("Purpose"));
    expect(types).toEqual([
      "NSPrivacyCollectedDataTypeUserID",
      "NSPrivacyCollectedDataTypeGameplayContent",
    ]);
    expect(manifest).toMatch(/<key>NSPrivacyTracking<\/key>\s*<false\/>/);
  });

  it("has the brand app icon and both splash appearances", () => {
    const assets = join(IOS_APP_DIR, "App", "Assets.xcassets");
    expect(existsSync(join(assets, "AppIcon.appiconset", "AppIcon-512@2x.png"))).toBe(true);
    const splash = JSON.parse(read(assets, "Splash.imageset", "Contents.json")) as {
      images: { filename: string; appearances?: unknown }[];
    };
    expect(splash.images.filter((image) => image.appearances)).toHaveLength(3);
    for (const image of splash.images) {
      expect(existsSync(join(assets, "Splash.imageset", image.filename)), image.filename).toBe(
        true,
      );
    }
  });
});

describe("Android project", () => {
  const gradle = read(ANDROID, "app", "build.gradle");

  it("has the application id and version 1.0.0 (1)", () => {
    expect(gradle).toContain('applicationId "app.w3dev.elementforge"');
    expect(gradle).toContain('namespace = "app.w3dev.elementforge"');
    expect(gradle).toContain("versionCode 1");
    expect(gradle).toContain('versionName "1.0.0"');
    expect(
      existsSync(join(ANDROID, "app/src/main/java/app/w3dev/elementforge/MainActivity.java")),
    ).toBe(true);
  });

  it("is portrait, names the app and asks only for the network", () => {
    const manifest = read(ANDROID, "app/src/main/AndroidManifest.xml");
    expect(manifest).toContain('android:screenOrientation="portrait"');
    expect(
      [...manifest.matchAll(/uses-permission android:name="([^"]+)"/g)].map((m) => m[1]),
    ).toEqual(["android.permission.INTERNET"]);
    expect(read(ANDROID, "app/src/main/res/values/strings.xml")).toContain(
      `<string name="app_name">${GAME_TITLE}</string>`,
    );
  });

  it("includes the Firebase authentication plugin and the brand colours", () => {
    expect(read(ANDROID, "app/capacitor.build.gradle")).toContain(
      "capacitor-firebase-authentication",
    );
    expect(read(ANDROID, "app/src/main/res/values/ic_launcher_background.xml")).toContain(
      GAME_BACKGROUND,
    );
    expect(read(ANDROID, "app/src/main/res/values/styles.xml")).toContain(GAME_BACKGROUND);
    expect(existsSync(join(ANDROID, "app/src/main/res/drawable/splash.png"))).toBe(true);
    expect(
      existsSync(join(ANDROID, "app/src/main/res/mipmap-xxxhdpi/ic_launcher_foreground.png")),
    ).toBe(true);
  });

  it("commits no build output", () => {
    // Ignore rules are directory patterns: probe a file inside, which also works on a fresh clone
    // where the (untracked) directory does not exist yet.
    for (const path of [
      "app/build/x",
      "app/src/main/assets/public/x",
      "local.properties",
      ".gradle/x",
    ]) {
      const ignored = execFileSync(
        "git",
        ["check-ignore", `apps-games/element-forge/android/${path}`],
        {
          cwd: REPO_ROOT,
          encoding: "utf8",
        },
      );
      expect(ignored.trim().length, path).toBeGreaterThan(0);
    }
  });
});

describe("Capacitor config", () => {
  it("uses the brand background and never loads a remote url", () => {
    expect(config.backgroundColor).toBe(GAME_BACKGROUND);
    expect(config.plugins?.StatusBar).toMatchObject({ backgroundColor: GAME_BACKGROUND });
    expect(config.server).toBeUndefined();
  });

  it("builds the resources from the accepted art", () => {
    for (const file of [
      "icon.png",
      "icon-foreground.png",
      "icon-background.png",
      "splash.png",
      "splash-dark.png",
    ]) {
      expect(
        readFileSync(join(APP_DIR, "resources", file))
          .subarray(1, 4)
          .toString(),
      ).toBe("PNG");
    }
  });
});
