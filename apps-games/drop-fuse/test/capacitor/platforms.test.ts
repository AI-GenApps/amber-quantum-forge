import { existsSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { GAME_BACKGROUND, GAME_TITLE } from "../../src/brand";
import { ANDROID_DIR, ANDROID_RES, APP_DIR, IOS_APP, IOS_DIR, read } from "./files";

const APP_ID = "app.w3dev.dropfuse";
const TEAM = "54GU9HH6YU";
const PLACEHOLDER = "com.googleusercontent.apps.REPLACE_WITH_REVERSED_CLIENT_ID";

function plistArray(plist: string, key: string): string[] {
  const match = new RegExp(`<key>${key}</key>\\s*<array>([\\s\\S]*?)</array>`).exec(plist);
  if (match === null) throw new Error(`Info.plist has no ${key}`);
  return [...(match[1] ?? "").matchAll(/<string>([^<]*)<\/string>/g)].map((m) => m[1] ?? "");
}

const xmlEscape = (text: string): string => text.replaceAll("&", "&amp;");
const storyboardColour = (hex: string): string => {
  const channel = (at: number) => Number.parseInt(hex.slice(at, at + 2), 16) / 255;
  return `red="${channel(1)}" green="${channel(3)}" blue="${channel(5)}"`;
};

describe("capacitor platform projects exist", () => {
  it("has the Capacitor 8 android structure", () => {
    for (const path of [
      "build.gradle",
      "settings.gradle",
      "variables.gradle",
      "capacitor.settings.gradle",
      "app/build.gradle",
      "app/src/main/AndroidManifest.xml",
      "app/src/main/java/app/w3dev/dropfuse/MainActivity.java",
    ]) {
      expect(existsSync(join(ANDROID_DIR, path)), path).toBe(true);
    }
  });

  it("has the Capacitor 8 ios structure with Swift Package Manager and XcodeGen", () => {
    for (const path of [
      "App/project.yml",
      "App/App.xcodeproj/project.pbxproj",
      "App/App/Info.plist",
      "App/App/App.entitlements",
      "App/App/PrivacyInfo.xcprivacy",
      "App/App/GoogleService-Info.plist.template",
      "App/CapApp-SPM/Package.swift",
    ]) {
      expect(existsSync(join(IOS_DIR, path)), path).toBe(true);
    }
    expect(existsSync(join(IOS_DIR, "App/Podfile"))).toBe(false);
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
    const title = xmlEscape(GAME_TITLE);
    expect(strings).toContain(`<string name="app_name">${title}</string>`);
    expect(strings).toContain(`<string name="title_activity_main">${title}</string>`);
    expect(strings).toContain(`<string name="package_name">${APP_ID}</string>`);
  });

  it("keeps the activity class in the app id package", () => {
    const activity = read(ANDROID_DIR, "app/src/main/java/app/w3dev/dropfuse/MainActivity.java");
    expect(activity).toContain(`package ${APP_ID};`);
  });
});

describe("android manifest", () => {
  const manifest = read(ANDROID_DIR, "app/src/main/AndroidManifest.xml");

  it("locks the main activity to portrait", () => {
    const activity = /<activity[\s\S]*?>/.exec(manifest)?.[0] ?? "";
    expect(activity).toContain('android:name=".MainActivity"');
    expect(activity).toContain('android:screenOrientation="portrait"');
    expect(manifest).not.toMatch(/landscape/i);
  });

  it("keeps Capacitor's default permissions (INTERNET only)", () => {
    const permissions = [...manifest.matchAll(/<uses-permission android:name="([^"]+)"/g)].map(
      (m) => m[1],
    );
    expect(permissions).toEqual(["android.permission.INTERNET"]);
  });

  it("paints the launch theme, status bar and adaptive icon background in the brand colour", () => {
    const styles = read(ANDROID_RES, "values/styles.xml");
    expect(styles).toContain(`<item name="android:statusBarColor">${GAME_BACKGROUND}</item>`);
    expect(styles).toContain(`<item name="android:windowBackground">${GAME_BACKGROUND}</item>`);
    expect(read(ANDROID_RES, "values/ic_launcher_background.xml")).toContain(GAME_BACKGROUND);
  });
});

describe("ios identity, version, signing and orientation", () => {
  const plist = read(IOS_APP, "Info.plist");
  const project = read(IOS_DIR, "App/App.xcodeproj/project.pbxproj");
  const yml = read(IOS_DIR, "App/project.yml");

  it("uses the app id as bundle identifier in every configuration", () => {
    const ids = [...project.matchAll(/PRODUCT_BUNDLE_IDENTIFIER = ([^;]+);/g)].map((m) => m[1]);
    expect(ids.length).toBeGreaterThanOrEqual(2);
    for (const id of ids) expect(id).toBe(APP_ID);
    expect(plist).toContain("<string>$(PRODUCT_BUNDLE_IDENTIFIER)</string>");
    expect(yml).toContain(`PRODUCT_BUNDLE_IDENTIFIER: ${APP_ID}`);
  });

  it("is marketing version 1.0.0, build 1", () => {
    const marketing = [...project.matchAll(/MARKETING_VERSION = ([^;]+);/g)].map((m) => m[1]);
    const build = [...project.matchAll(/CURRENT_PROJECT_VERSION = ([^;]+);/g)].map((m) => m[1]);
    expect(marketing.length).toBeGreaterThanOrEqual(2);
    expect(new Set(marketing)).toEqual(new Set(["1.0.0"]));
    expect(new Set(build)).toEqual(new Set(["1"]));
    expect(plist).toContain("<string>$(MARKETING_VERSION)</string>");
    expect(plist).toContain("<string>$(CURRENT_PROJECT_VERSION)</string>");
  });

  it("signs automatically with team 54GU9HH6YU", () => {
    const teams = [...project.matchAll(/DEVELOPMENT_TEAM = ([^;]+);/g)].map((m) => m[1]);
    expect(teams.length).toBeGreaterThanOrEqual(2);
    expect(new Set(teams)).toEqual(new Set([TEAM]));
    expect(project).toContain("CODE_SIGN_STYLE = Automatic;");
    expect(project).toContain("CODE_SIGN_ENTITLEMENTS = App/App.entitlements;");
  });

  it("is regenerated from project.yml, which holds the same settings", () => {
    expect(yml).toContain(`DEVELOPMENT_TEAM: ${TEAM}`);
    expect(yml).toContain('MARKETING_VERSION: "1.0.0"');
    expect(yml).toContain('CURRENT_PROJECT_VERSION: "1"');
    expect(yml).toContain("CODE_SIGN_STYLE: Automatic");
  });

  it("has the Sign in with Apple entitlement", () => {
    const entitlements = read(IOS_APP, "App.entitlements");
    expect(entitlements).toMatch(
      /<key>com\.apple\.developer\.applesignin<\/key>\s*<array>\s*<string>Default<\/string>/,
    );
  });

  it("keeps a placeholder URL scheme for the Google REVERSED_CLIENT_ID", () => {
    expect(plistArray(plist, "CFBundleURLSchemes")).toEqual([PLACEHOLDER]);
    expect(read(IOS_APP, "GoogleService-Info.plist.template")).toContain(
      `<string>${PLACEHOLDER}</string>`,
    );
    expect(read(IOS_APP, "GoogleService-Info.plist.template")).toContain(
      `<string>${APP_ID}</string>`,
    );
  });

  it("shows the game title as the display name", () => {
    expect(plist).toMatch(
      new RegExp(`<key>CFBundleDisplayName</key>\\s*<string>${xmlEscape(GAME_TITLE)}</string>`),
    );
  });

  it("lists only portrait for iPhone and iPad and declares no extra encryption", () => {
    expect(plistArray(plist, "UISupportedInterfaceOrientations")).toEqual([
      "UIInterfaceOrientationPortrait",
    ]);
    expect(plistArray(plist, "UISupportedInterfaceOrientations~ipad")).toEqual([
      "UIInterfaceOrientationPortrait",
    ]);
    expect(plist).toMatch(/<key>UIRequiresFullScreen<\/key>\s*<true\/>/);
    expect(plist).toMatch(/<key>ITSAppUsesNonExemptEncryption<\/key>\s*<false\/>/);
  });

  it("paints the launch screen in the brand colour", () => {
    const storyboard = read(IOS_APP, "Base.lproj/LaunchScreen.storyboard");
    expect(storyboard).toContain(storyboardColour(GAME_BACKGROUND));
  });

  it("declares the privacy manifest without tracking and bundles it", () => {
    const manifest = read(IOS_APP, "PrivacyInfo.xcprivacy");
    expect(manifest).toMatch(/<key>NSPrivacyTracking<\/key>\s*<false\/>/);
    expect(manifest).toContain("NSPrivacyCollectedDataTypeUserID");
    expect(manifest).toContain("NSPrivacyCollectedDataTypeGameplayContent");
    expect(yml).toContain("path: App/PrivacyInfo.xcprivacy");
    expect(project).toContain("PrivacyInfo.xcprivacy in Resources");
  });
});

describe("capacitor config source", () => {
  const source = read(APP_DIR, "capacitor.config.ts");

  it("has no server.url and the brand background and status bar", () => {
    expect(source).not.toMatch(/\bserver\s*:/);
    expect(source).not.toMatch(/\burl\s*:/);
    expect(source).toContain(`backgroundColor: "${GAME_BACKGROUND}"`);
    expect(source).toContain(`StatusBar: { style: "DARK", backgroundColor: "${GAME_BACKGROUND}"`);
    expect(source).toContain(`appId: "${APP_ID}"`);
    expect(source).toContain(`appName: "${GAME_TITLE}"`);
  });
});

describe("package scripts", () => {
  it("has cap:sync and the brand asset script", () => {
    const pkg = JSON.parse(read(APP_DIR, "package.json")) as { scripts: Record<string, string> };
    expect(pkg.scripts["cap:sync"]).toBe("vite build && cap sync");
    expect(pkg.scripts["brand:assets"]).toBe("capacitor-assets generate --android --ios");
  });
});
