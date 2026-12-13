import { existsSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { GAME_TITLE } from "../../src/brand";
import { ANDROID_DIR, ANDROID_RES, APP_DIR, committedFiles, IOS_APP, IOS_DIR, read } from "./files";

const APP_ID = "app.w3dev.solitaire";
const TABLE_TEAL = "#0F2E35";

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
      "app/src/main/java/app/w3dev/solitaire/MainActivity.java",
    ]) {
      expect(existsSync(join(ANDROID_DIR, path)), path).toBe(true);
    }
  });

  it("has the Capacitor 8 ios structure with Swift Package Manager", () => {
    for (const path of [
      "App/App.xcodeproj/project.pbxproj",
      "App/project.yml",
      "App/App/Info.plist",
      "App/App/AppDelegate.swift",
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

  it("is version 1.0 (code 1)", () => {
    expect(gradle).toContain('versionName "1.0"');
    expect(gradle).toContain("versionCode 1\n");
  });

  it("names the app in strings.xml from brand.ts", () => {
    const strings = read(ANDROID_RES, "values/strings.xml");
    expect(strings).toContain(`<string name="app_name">${GAME_TITLE}</string>`);
    expect(strings).toContain(`<string name="title_activity_main">${GAME_TITLE}</string>`);
    expect(strings).toContain(`<string name="package_name">${APP_ID}</string>`);
  });

  it("keeps the activity class in the app id package", () => {
    const activity = read(ANDROID_DIR, "app/src/main/java/app/w3dev/solitaire/MainActivity.java");
    expect(activity).toContain(`package ${APP_ID};`);
  });

  it("applies the google-services plugin only when google-services.json exists", () => {
    expect(gradle).toContain("com.google.gms.google-services");
    expect(
      committedFiles("android").filter((file) => file.endsWith("google-services.json")),
    ).toEqual([]);
  });
});

describe("android manifest and orientation", () => {
  const manifest = read(ANDROID_DIR, "app/src/main/AndroidManifest.xml");
  const activity = read(ANDROID_DIR, "app/src/main/java/app/w3dev/solitaire/MainActivity.java");

  it("leaves landscape open in the manifest and locks phones to portrait in MainActivity", () => {
    expect(manifest).not.toContain("screenOrientation");
    expect(activity).toContain("smallestScreenWidthDp < TABLET_MIN_SMALLEST_WIDTH_DP");
    expect(activity).toContain("SCREEN_ORIENTATION_PORTRAIT");
    expect(activity).toContain("TABLET_MIN_SMALLEST_WIDTH_DP = 600");
  });

  it("keeps Capacitor's default permissions (INTERNET only)", () => {
    const permissions = [...manifest.matchAll(/<uses-permission android:name="([^"]+)"/g)].map(
      (m) => m[1],
    );
    expect(permissions).toEqual(["android.permission.INTERNET"]);
  });

  it("uses the launcher icons", () => {
    expect(manifest).toContain('android:icon="@mipmap/ic_launcher"');
    expect(manifest).toContain('android:roundIcon="@mipmap/ic_launcher_round"');
  });

  it("paints the launch theme and system bars teal, and the adaptive icon background", () => {
    const styles = read(ANDROID_RES, "values/styles.xml");
    expect(styles.split(TABLE_TEAL).length - 1).toBeGreaterThanOrEqual(5);
    expect(read(ANDROID_RES, "values/ic_launcher_background.xml")).toContain("#052F35");
  });
});

describe("ios identity, version and orientation", () => {
  const plist = read(IOS_APP, "Info.plist");
  const project = read(IOS_DIR, "App/App.xcodeproj/project.pbxproj");

  it("uses the app id as bundle identifier in every configuration", () => {
    const ids = [...project.matchAll(/PRODUCT_BUNDLE_IDENTIFIER = ([^;]+);/g)].map((m) => m[1]);
    expect(ids.length).toBeGreaterThanOrEqual(2);
    for (const id of ids) expect(id).toBe(APP_ID);
    expect(plist).toContain("<string>$(PRODUCT_BUNDLE_IDENTIFIER)</string>");
  });

  it("is marketing version 1.0, build 1", () => {
    const marketing = [...project.matchAll(/MARKETING_VERSION = ([^;]+);/g)].map((m) => m[1]);
    const build = [...project.matchAll(/CURRENT_PROJECT_VERSION = ([^;]+);/g)].map((m) => m[1]);
    expect(new Set(marketing)).toEqual(new Set(["1.0"]));
    expect(new Set(build)).toEqual(new Set(["1"]));
    expect(plist).toContain("<string>$(MARKETING_VERSION)</string>");
    expect(plist).toContain("<string>$(CURRENT_PROJECT_VERSION)</string>");
  });

  it("shows the game title as the display name", () => {
    expect(plist).toMatch(
      new RegExp(`<key>CFBundleDisplayName</key>\\s*<string>${GAME_TITLE}</string>`),
    );
  });

  it("is portrait only on iPhone and keeps all four orientations on iPad", () => {
    expect(plistArray(plist, "UISupportedInterfaceOrientations")).toEqual([
      "UIInterfaceOrientationPortrait",
    ]);
    expect(plistArray(plist, "UISupportedInterfaceOrientations~ipad").sort()).toEqual([
      "UIInterfaceOrientationLandscapeLeft",
      "UIInterfaceOrientationLandscapeRight",
      "UIInterfaceOrientationPortrait",
      "UIInterfaceOrientationPortraitUpsideDown",
    ]);
    expect(plist).toMatch(/<key>UIRequiresFullScreen<\/key>\s*<true\/>/);
  });

  it("paints the launch screen table teal", () => {
    const storyboard = read(IOS_APP, "Base.lproj/LaunchScreen.storyboard");
    expect(storyboard).toContain(
      'red="0.058823529411764705" green="0.1803921568627451" blue="0.20784313725490197"',
    );
  });

  it("declares export compliance and a Google URL scheme placeholder to replace", () => {
    expect(plist).toMatch(/<key>ITSAppUsesNonExemptEncryption<\/key>\s*<false\/>/);
    expect(plist).toContain("com.googleusercontent.apps.");
  });
});

describe("ios sign-in, privacy and Firebase config", () => {
  it("has the Sign in with Apple entitlement wired into the project", () => {
    expect(read(IOS_APP, "App.entitlements")).toContain("com.apple.developer.applesignin");
    expect(read(IOS_DIR, "App/App.xcodeproj/project.pbxproj")).toContain(
      "CODE_SIGN_ENTITLEMENTS = App/App.entitlements",
    );
  });

  it("ships a privacy manifest that declares no tracking", () => {
    const manifest = read(IOS_APP, "PrivacyInfo.xcprivacy");
    expect(manifest).toMatch(/<key>NSPrivacyTracking<\/key>\s*<false\/>/);
    expect(read(IOS_DIR, "App/App.xcodeproj/project.pbxproj")).toContain("PrivacyInfo.xcprivacy");
  });

  it("commits only the Firebase config template, never the real files", () => {
    const template = read(IOS_APP, "GoogleService-Info.plist.template");
    expect(template).toContain("<string>app.w3dev.solitaire</string>");
    expect(template).toContain("YOUR_FIREBASE_API_KEY");
    const files = [...committedFiles("android"), ...committedFiles("ios")];
    expect(
      files.filter((file) => /GoogleService-Info\.plist$|google-services\.json$/.test(file)),
    ).toEqual([]);
  });
});

describe("capacitor config source", () => {
  const source = read(APP_DIR, "capacitor.config.ts");

  it("has no server.url and the table teal background and status bar", () => {
    expect(source).not.toMatch(/\bserver\s*:/);
    expect(source).not.toMatch(/\burl\s*:/);
    expect(source).toContain(`backgroundColor: "${TABLE_TEAL}"`);
    expect(source).toContain(`StatusBar: { style: "DARK", backgroundColor: "${TABLE_TEAL}"`);
  });

  it("keeps Apple and Google native sign-in without the Facebook SDK", () => {
    expect(source).toContain("skipNativeAuth: true");
    expect(source).toContain('providers: ["apple.com", "google.com"]');
    expect(source).toContain('"@capacitor-firebase/authentication": ["Google"]');
  });
});

describe("package scripts and tsconfig", () => {
  it("has the brand and cap:sync scripts and type-checks the render script", () => {
    const pkg = JSON.parse(read(APP_DIR, "package.json")) as { scripts: Record<string, string> };
    expect(pkg.scripts["cap:sync"]).toBe("vite build && cap sync");
    expect(pkg.scripts["brand:sources"]).toBe("bun scripts/render-brand-sources.ts");
    expect(pkg.scripts["brand:assets"]).toBe(
      "capacitor-assets generate --android --ios && bun scripts/generate-app-icons.ts",
    );
    expect(pkg.scripts["brand:ios-icons"]).toBe("bun scripts/generate-app-icons.ts");
    expect(read(APP_DIR, "tsconfig.json")).toContain('"scripts"');
  });
});
