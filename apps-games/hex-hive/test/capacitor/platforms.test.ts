import { existsSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { GAME_BACKGROUND, GAME_TITLE } from "../../src/brand";
import {
  ANDROID_DIR,
  ANDROID_RES,
  APP_DIR,
  committedFiles,
  IOS_APP,
  IOS_DIR,
  isIgnored,
  read,
} from "./files";

const APP_ID = "app.w3dev.hexhive";
const TEAM = "54GU9HH6YU";

function plistArray(plist: string, key: string): string[] {
  const match = new RegExp(`<key>${key}</key>\\s*<array>([\\s\\S]*?)</array>`).exec(plist);
  if (match === null) throw new Error(`Info.plist has no ${key}`);
  return [...(match[1] ?? "").matchAll(/<string>([^<]*)<\/string>/g)].map((m) => m[1] ?? "");
}

describe("capacitor platform projects exist", () => {
  it("has the Capacitor 8 android structure", () => {
    for (const path of [
      "build.gradle",
      "settings.gradle",
      "variables.gradle",
      "capacitor.settings.gradle",
      "app/build.gradle",
      "app/src/main/AndroidManifest.xml",
      "app/src/main/java/app/w3dev/hexhive/MainActivity.java",
    ]) {
      expect(existsSync(join(ANDROID_DIR, path)), path).toBe(true);
    }
  });

  it("has the Capacitor 8 ios structure: XcodeGen project.yml, generated project, SPM", () => {
    for (const path of [
      "App/project.yml",
      "App/App.xcodeproj/project.pbxproj",
      "App/App/Info.plist",
      "App/App/App.entitlements",
      "App/App/PrivacyInfo.xcprivacy",
      "App/App/AppDelegate.swift",
      "App/CapApp-SPM/Package.swift",
    ]) {
      expect(existsSync(join(IOS_DIR, path)), path).toBe(true);
    }
    expect(existsSync(join(IOS_DIR, "App/Podfile"))).toBe(false);
  });

  it("commits no build output, web copy or secret", () => {
    const files = [...committedFiles("android"), ...committedFiles("ios")];
    const banned = [
      /\/build\//,
      /\/DerivedData\//,
      /\.xcarchive/,
      /xcuserdata/,
      /\/public\//,
      /capacitor\.config\.json$/,
      /\/config\.xml$/,
      /capacitor-cordova-/,
      /\.gradle\//,
      /local\.properties$/,
      /\.(apk|aab|ipa)$/,
      /GoogleService-Info\.plist$/,
      /google-services\.json$/,
    ];
    for (const file of files) {
      for (const pattern of banned) expect(file, String(pattern)).not.toMatch(pattern);
    }
    expect(files).toContain("ios/App/App/GoogleService-Info.plist.template");
  });

  it("ignores the real Firebase config files", () => {
    expect(isIgnored("ios/App/App/GoogleService-Info.plist")).toBe(true);
    expect(isIgnored("android/app/google-services.json")).toBe(true);
  });
});

describe("android identity and version", () => {
  const gradle = read(ANDROID_DIR, "app/build.gradle");

  it("uses the app id as namespace and applicationId", () => {
    expect(gradle).toContain(`namespace = "${APP_ID}"`);
    expect(gradle).toContain(`applicationId "${APP_ID}"`);
  });

  it("is version 1.0.0 (code 1)", () => {
    expect(gradle).toContain('versionName "1.0.0"');
    expect(gradle).toContain("versionCode 1\n");
  });

  it("names the app in strings.xml", () => {
    const strings = read(ANDROID_RES, "values/strings.xml");
    expect(strings).toContain(`<string name="app_name">${GAME_TITLE}</string>`);
    expect(strings).toContain(`<string name="title_activity_main">${GAME_TITLE}</string>`);
    expect(strings).toContain(`<string name="package_name">${APP_ID}</string>`);
  });

  it("keeps the activity class in the app id package", () => {
    const activity = read(ANDROID_DIR, "app/src/main/java/app/w3dev/hexhive/MainActivity.java");
    expect(activity).toContain(`package ${APP_ID};`);
  });

  it("locks the main activity to portrait with INTERNET as the only permission", () => {
    const manifest = read(ANDROID_DIR, "app/src/main/AndroidManifest.xml");
    expect(/<activity[\s\S]*?>/.exec(manifest)?.[0]).toContain(
      'android:screenOrientation="portrait"',
    );
    const permissions = [...manifest.matchAll(/<uses-permission android:name="([^"]+)"/g)].map(
      (m) => m[1],
    );
    expect(permissions).toEqual(["android.permission.INTERNET"]);
  });

  it("paints the launch theme and adaptive icon background in the brand colour", () => {
    const styles = read(ANDROID_RES, "values/styles.xml");
    expect(styles).toContain(`<item name="android:windowBackground">${GAME_BACKGROUND}</item>`);
    expect(read(ANDROID_RES, "values/ic_launcher_background.xml")).toContain(GAME_BACKGROUND);
  });
});

describe("ios identity, signing, version and orientation", () => {
  const plist = read(IOS_APP, "Info.plist");
  const project = read(IOS_DIR, "App/App.xcodeproj/project.pbxproj");
  const yml = read(IOS_DIR, "App/project.yml");

  it("keeps every setting in project.yml: bundle id, team, automatic signing, version", () => {
    expect(yml).toContain(`PRODUCT_BUNDLE_IDENTIFIER: ${APP_ID}`);
    expect(yml).toContain(`DEVELOPMENT_TEAM: ${TEAM}`);
    expect(yml).toContain("CODE_SIGN_STYLE: Automatic");
    expect(yml).toContain('MARKETING_VERSION: "1.0.0"');
    expect(yml).toContain('CURRENT_PROJECT_VERSION: "1"');
    expect(yml).toContain("CODE_SIGN_ENTITLEMENTS: App/App.entitlements");
    expect(yml).not.toMatch(/chess/i);
  });

  it("has the generated project in step with project.yml", () => {
    const ids = [...project.matchAll(/PRODUCT_BUNDLE_IDENTIFIER = ([^;]+);/g)].map((m) => m[1]);
    expect(ids.length).toBeGreaterThanOrEqual(2);
    for (const id of ids) expect(id).toBe(APP_ID);
    const marketing = [...project.matchAll(/MARKETING_VERSION = ([^;]+);/g)].map((m) => m[1]);
    const build = [...project.matchAll(/CURRENT_PROJECT_VERSION = ([^;]+);/g)].map((m) => m[1]);
    expect(new Set(marketing)).toEqual(new Set(["1.0.0"]));
    expect(new Set(build)).toEqual(new Set(["1"]));
    const teams = [...project.matchAll(/DEVELOPMENT_TEAM = ([^;]+);/g)].map((m) => m[1]);
    expect(new Set(teams)).toEqual(new Set([TEAM]));
    expect(project).toContain("CODE_SIGN_STYLE = Automatic");
    expect(project).toContain("CODE_SIGN_ENTITLEMENTS = App/App.entitlements");
    expect(plist).toContain("<string>$(MARKETING_VERSION)</string>");
    expect(plist).toContain("<string>$(CURRENT_PROJECT_VERSION)</string>");
  });

  it("has the Sign in with Apple entitlement", () => {
    const entitlements = read(IOS_APP, "App.entitlements");
    expect(entitlements).toContain("com.apple.developer.applesignin");
    expect(entitlements).toContain("<string>Default</string>");
  });

  it("shows the game title as the display name", () => {
    expect(plist).toMatch(
      new RegExp(`<key>CFBundleDisplayName</key>\\s*<string>${GAME_TITLE}</string>`),
    );
  });

  it("lists only portrait", () => {
    expect(plistArray(plist, "UISupportedInterfaceOrientations")).toEqual([
      "UIInterfaceOrientationPortrait",
    ]);
    expect(plistArray(plist, "UISupportedInterfaceOrientations~ipad")).toEqual([
      "UIInterfaceOrientationPortrait",
    ]);
  });

  it("has a Google URL scheme placeholder that TestFlight mode fills in", () => {
    expect(plistArray(plist, "CFBundleURLSchemes")).toEqual([
      "com.googleusercontent.apps.REPLACE_WITH_REVERSED_CLIENT_ID",
    ]);
    const template = read(IOS_APP, "GoogleService-Info.plist.template");
    expect(template).toContain(`<string>${APP_ID}</string>`);
    expect(template).toContain("REPLACE_WITH_REVERSED_CLIENT_ID");
    expect(template).not.toMatch(/\d{12}-[a-z0-9]{32}/);
  });

  it("declares no tracking and the collected data types in the privacy manifest", () => {
    const manifest = read(IOS_APP, "PrivacyInfo.xcprivacy");
    expect(manifest).toMatch(/<key>NSPrivacyTracking<\/key>\s*<false\/>/);
    for (const type of ["UserID", "GameplayContent", "OtherUserContent", "ProductInteraction"]) {
      expect(manifest).toContain(`NSPrivacyCollectedDataType${type}`);
    }
  });

  it("does not ship another game's icon plugin", () => {
    expect(read(IOS_APP, "SceneDelegate.swift")).not.toMatch(/Chess/);
  });
});

describe("capacitor config source and scripts", () => {
  const source = read(APP_DIR, "capacitor.config.ts");

  it("has the app id, the brand name, no server.url and the brand colours", () => {
    expect(source).toContain(`appId: "${APP_ID}"`);
    expect(source).toContain(`appName: "${GAME_TITLE}"`);
    expect(source).not.toMatch(/\bserver\s*:/);
    expect(source).toContain(`backgroundColor: "${GAME_BACKGROUND}"`);
  });

  it("has the cap:sync and brand:assets scripts", () => {
    const pkg = JSON.parse(read(APP_DIR, "package.json")) as { scripts: Record<string, string> };
    expect(pkg.scripts["cap:sync"]).toBe("vite build && cap sync");
    expect(pkg.scripts["brand:assets"]).toBe("capacitor-assets generate --android --ios");
  });
});
