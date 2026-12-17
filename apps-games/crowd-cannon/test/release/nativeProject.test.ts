import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { GAME_TITLE } from "../../src/brand";
import {
  ANDROID_DIR,
  ANDROID_RES,
  APP_DIR,
  committedFiles,
  IOS_APP,
  IOS_DIR,
  REPO_ROOT,
  read,
} from "./paths";

const APP_ID = "com.zyberstudio.games.glimmerhorn";
const REVERSED_CLIENT_ID =
  "com.googleusercontent.apps.698799279720-emib954lr3gqnu3sbetvle1uktnv0619";
const TEAM = "54GU9HH6YU";

const plistArray = (plist: string, key: string): string[] => {
  const match = new RegExp(`<key>${key}</key>\\s*<array>([\\s\\S]*?)</array>`).exec(plist);
  if (match === null) throw new Error(`Info.plist has no ${key}`);
  return [...(match[1] ?? "").matchAll(/<string>([^<]*)<\/string>/g)].map((m) => m[1] ?? "");
};

const settingValues = (project: string, name: string): string[] =>
  [...project.matchAll(new RegExp(`${name} = ([^;]+);`, "g"))].map((m) => m[1] ?? "");

describe("capacitor platform projects exist", () => {
  it("has the Capacitor 8 android structure", () => {
    for (const path of [
      "build.gradle",
      "settings.gradle",
      "variables.gradle",
      "capacitor.settings.gradle",
      "app/build.gradle",
      "app/src/main/AndroidManifest.xml",
      "app/src/main/java/com/zyberstudio/games/glimmerhorn/MainActivity.java",
    ]) {
      expect(existsSync(join(ANDROID_DIR, path)), path).toBe(true);
    }
  });

  it("has the Capacitor 8 ios structure with Swift Package Manager and XcodeGen", () => {
    for (const path of [
      "App/project.yml",
      "App/App.xcodeproj/project.pbxproj",
      "App/App/Info.plist",
      "App/App/AppDelegate.swift",
      "App/CapApp-SPM/Package.swift",
    ]) {
      expect(existsSync(join(IOS_DIR, path)), path).toBe(true);
    }
    expect(existsSync(join(IOS_DIR, "App/Podfile"))).toBe(false);
  });

  it("registers the shipped plugins on both platforms", () => {
    const spm = read(IOS_DIR, "App/CapApp-SPM/Package.swift");
    for (const name of [
      "Firebase",
      "App",
      "Haptics",
      "Preferences",
      "ScreenOrientation",
      "Share",
    ]) {
      expect(spm, name).toContain(
        `Capacitor${name === "Firebase" ? "FirebaseAuthentication" : name}`,
      );
    }
    expect(spm).toContain("StatusBar");
    expect(spm).toContain('traits: ["Google"]');
    const settings = read(ANDROID_DIR, "capacitor.settings.gradle");
    expect(settings).toContain(":capacitor-firebase-authentication");
    expect(settings).toContain(":capacitor-haptics");
  });
});

describe("nothing generated is committed", () => {
  it("keeps build output, local config and secrets out of git", () => {
    const files = [...committedFiles("android"), ...committedFiles("ios")];
    const banned = [
      /\/build\//,
      /\.gradle\//,
      /local\.properties$/,
      /google-services\.json$/,
      /GoogleService-Info\.plist$/,
      /\/public\//,
      /capacitor\.config\.json$/,
      /\/config\.xml$/,
      /DerivedData/,
      /xcuserdata/,
      /\.(apk|aab|ipa|xcarchive)$/,
    ];
    for (const file of files) {
      for (const pattern of banned) expect(file, `${file} vs ${pattern}`).not.toMatch(pattern);
    }
    expect(files.some((f) => f.endsWith("GoogleService-Info.plist.template"))).toBe(true);
  });

  it("gitignores the real Firebase files and keeps only templates", () => {
    const ignore = read(REPO_ROOT, ".gitignore");
    expect(ignore).toContain("**/GoogleService-Info.plist");
    expect(ignore).toContain("!**/GoogleService-Info.plist.template");
    expect(ignore).toContain("**/google-services.json");
  });

  it("keeps signing keys out of this public repository", () => {
    const ignore = read(REPO_ROOT, ".gitignore");
    for (const pattern of ["*.jks", "*.keystore", "*.p12"]) expect(ignore).toContain(pattern);
    const files = [...committedFiles("android"), ...committedFiles("ios")];
    for (const file of files) expect(file, file).not.toMatch(/\.(jks|keystore|p12)$/);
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

  it("ships an Android Firebase template with the right package and no real ids", () => {
    const template = read(ANDROID_DIR, "app/google-services.json.template");
    expect(template).toContain(`"package_name": "${APP_ID}"`);
    expect(template).toContain("YOUR_FIREBASE_API_KEY");
    expect(template).not.toMatch(/AIza[0-9A-Za-z_-]{20,}/);
    expect(existsSync(join(ANDROID_DIR, "app/google-services.json"))).toBe(false);
    expect(read(ANDROID_DIR, "app/build.gradle")).toContain("com.google.gms.google-services");
  });

  it("names the app in strings.xml and keeps the activity in the app id package", () => {
    const strings = read(ANDROID_RES, "values/strings.xml");
    expect(strings).toContain(`<string name="app_name">${GAME_TITLE}</string>`);
    expect(strings).toContain(`<string name="title_activity_main">${GAME_TITLE}</string>`);
    expect(strings).toContain(`<string name="package_name">${APP_ID}</string>`);
    const activity = read(
      ANDROID_DIR,
      "app/src/main/java/com/zyberstudio/games/glimmerhorn/MainActivity.java",
    );
    expect(activity).toContain(`package ${APP_ID};`);
  });

  it("locks portrait, asks only for INTERNET and uses the launcher icons", () => {
    const manifest = read(ANDROID_DIR, "app/src/main/AndroidManifest.xml");
    const activity = /<activity[\s\S]*?>/.exec(manifest)?.[0] ?? "";
    expect(activity).toContain('android:screenOrientation="portrait"');
    expect(manifest).not.toMatch(/landscape/i);
    const permissions = [...manifest.matchAll(/<uses-permission android:name="([^"]+)"/g)].map(
      (m) => m[1],
    );
    expect(permissions).toEqual(["android.permission.INTERNET"]);
    expect(manifest).toContain('android:icon="@mipmap/ic_launcher"');
    expect(manifest).toContain('android:roundIcon="@mipmap/ic_launcher_round"');
  });

  it("paints the launch theme and the adaptive icon with the brand colours", () => {
    const styles = read(ANDROID_RES, "values/styles.xml");
    expect(styles).toContain('<item name="android:statusBarColor">#0F1230</item>');
    expect(styles).toContain('<item name="android:windowBackground">#0F1230</item>');
    expect(read(ANDROID_RES, "values/ic_launcher_background.xml")).toContain("#0F1230");
  });

  it("generated launcher icons and splash at every density", () => {
    for (const density of ["mdpi", "hdpi", "xhdpi", "xxhdpi", "xxxhdpi"]) {
      for (const name of ["ic_launcher", "ic_launcher_foreground", "ic_launcher_round"]) {
        expect(
          existsSync(join(ANDROID_RES, `mipmap-${density}/${name}.png`)),
          `${density} ${name}`,
        ).toBe(true);
      }
      expect(existsSync(join(ANDROID_RES, `drawable-port-${density}/splash.png`))).toBe(true);
      expect(existsSync(join(ANDROID_RES, `drawable-port-night-${density}/splash.png`))).toBe(true);
    }
  });
});

describe("ios identity, signing, version and orientation", () => {
  const plist = read(IOS_APP, "Info.plist");
  const project = read(IOS_DIR, "App/App.xcodeproj/project.pbxproj");
  const spec = read(IOS_DIR, "App/project.yml");

  it("uses the app id as bundle identifier in every configuration, set in project.yml", () => {
    const ids = settingValues(project, "PRODUCT_BUNDLE_IDENTIFIER");
    expect(ids.length).toBeGreaterThanOrEqual(2);
    for (const id of ids) expect(id).toBe(APP_ID);
    expect(spec).toContain(`PRODUCT_BUNDLE_IDENTIFIER: ${APP_ID}`);
    expect(plist).toContain("<string>$(PRODUCT_BUNDLE_IDENTIFIER)</string>");
  });

  it("signs automatically with the W3 Dev team", () => {
    expect(new Set(settingValues(project, "DEVELOPMENT_TEAM"))).toEqual(new Set([TEAM]));
    expect(new Set(settingValues(project, "CODE_SIGN_STYLE"))).toEqual(new Set(["Automatic"]));
    expect(spec).toContain(`DEVELOPMENT_TEAM: ${TEAM}`);
    expect(spec).toContain("CODE_SIGN_STYLE: Automatic");
  });

  it("is marketing version 1.0, build 1", () => {
    expect(new Set(settingValues(project, "MARKETING_VERSION"))).toEqual(new Set(["1.0"]));
    expect(new Set(settingValues(project, "CURRENT_PROJECT_VERSION"))).toEqual(new Set(["1"]));
    expect(spec).toContain('MARKETING_VERSION: "1.0"');
    expect(spec).toContain('CURRENT_PROJECT_VERSION: "1"');
    expect(plist).toContain("<string>$(MARKETING_VERSION)</string>");
    expect(plist).toContain("<string>$(CURRENT_PROJECT_VERSION)</string>");
  });

  it("targets iPhone only (no iPad layout or screenshots needed) and shows the game title", () => {
    expect(new Set(settingValues(project, "TARGETED_DEVICE_FAMILY"))).toEqual(new Set(["1"]));
    expect(plist).toMatch(
      new RegExp(`<key>CFBundleDisplayName</key>\\s*<string>${GAME_TITLE}</string>`),
    );
  });

  it("lists only portrait and requires full screen", () => {
    expect(plistArray(plist, "UISupportedInterfaceOrientations")).toEqual([
      "UIInterfaceOrientationPortrait",
    ]);
    expect(plist).not.toContain("UISupportedInterfaceOrientations~ipad");
    expect(plist).toMatch(/<key>UIRequiresFullScreen<\/key>\s*<true\/>/);
  });

  it("requires arm64 (all supported iPhones; armv7 is long gone)", () => {
    expect(plistArray(plist, "UIRequiredDeviceCapabilities")).toEqual(["arm64"]);
  });

  it("declares the Sign in with Apple entitlement", () => {
    const entitlements = read(IOS_APP, "App.entitlements");
    expect(entitlements).toMatch(
      /<key>com\.apple\.developer\.applesignin<\/key>\s*<array>\s*<string>Default<\/string>/,
    );
    expect(new Set(settingValues(project, "CODE_SIGN_ENTITLEMENTS"))).toEqual(
      new Set(["App/App.entitlements"]),
    );
  });

  it("registers the Google reversed client id as the only URL scheme (a public value, not a secret)", () => {
    expect(plistArray(plist, "CFBundleURLSchemes")).toEqual([REVERSED_CLIENT_ID]);
  });

  it("commits a Firebase template without real ids and never the real plist", () => {
    const template = read(IOS_APP, "GoogleService-Info.plist.template");
    expect(template).toContain(`<string>${APP_ID}</string>`);
    expect(template).toContain("YOUR_IOS_CLIENT_ID");
    expect(template).not.toContain(REVERSED_CLIENT_ID);
    expect(template).not.toMatch(/AIza[0-9A-Za-z_-]{20,}/);
    expect(existsSync(join(IOS_APP, "GoogleService-Info.plist"))).toBe(false);
  });

  it("declares no tracking and only the data the online features collect", () => {
    const privacy = read(IOS_APP, "PrivacyInfo.xcprivacy");
    expect(privacy).toMatch(/<key>NSPrivacyTracking<\/key>\s*<false\/>/);
    const types = [
      ...privacy.matchAll(/<string>(NSPrivacyCollectedDataType(?!Purpose)\w+)<\/string>/g),
    ].map((m) => m[1]);
    // Email, name and picture link come from an optional Apple or Google sign-in; the rest is the
    // account id, the cloud save and the leaderboard entry. No analytics, ads or purchase data.
    expect(types).toEqual([
      "NSPrivacyCollectedDataTypeEmailAddress",
      "NSPrivacyCollectedDataTypeName",
      "NSPrivacyCollectedDataTypeUserID",
      "NSPrivacyCollectedDataTypeGameplayContent",
      "NSPrivacyCollectedDataTypeOtherUserContent",
    ]);
  });

  it("paints the launch screen with the brand background and ships a dark splash", () => {
    const storyboard = read(IOS_APP, "Base.lproj/LaunchScreen.storyboard");
    expect(storyboard).toContain('red="0.058823529411764705" green="0.07058823529411765"');
    const splash = read(IOS_APP, "Assets.xcassets/Splash.imageset/Contents.json");
    expect(splash).toContain("dark");
    expect(splash).not.toContain("splash-2732x2732");
    expect(existsSync(join(IOS_APP, "Assets.xcassets/AppIcon.appiconset/AppIcon-512@2x.png"))).toBe(
      true,
    );
  });
});

describe("web layer in the native shell", () => {
  const main = readFileSync(join(APP_DIR, "src/main.tsx"), "utf8");

  it("locks portrait and leaves the service worker to the web build", () => {
    expect(main).toContain("lockPortrait: true");
    expect(main).toMatch(
      /import\.meta\.env\.PROD && !PORTAL_BUILD && !lifecycle\.isNative && "serviceWorker" in navigator/,
    );
  });

  it("is a Capacitor app with the owner's id, name and web dir", () => {
    const config = readFileSync(join(APP_DIR, "capacitor.config.ts"), "utf8");
    expect(config).toContain(`appId: "${APP_ID}"`);
    expect(config).toContain(`appName: "${GAME_TITLE}"`);
    expect(config).toContain('webDir: "dist"');
    expect(config).toContain("webContentsDebuggingEnabled: false");
    expect(config).toContain("skipNativeAuth: true");
  });

  it("respects safe-area insets on Android 15+ edge-to-edge by construction", () => {
    const config = readFileSync(join(APP_DIR, "capacitor.config.ts"), "utf8");
    expect(config).toContain('insetsHandling: "css"');
    const html = readFileSync(join(APP_DIR, "index.html"), "utf8");
    expect(html).toContain("viewport-fit=cover");
    const battle = readFileSync(join(APP_DIR, "src/styles/battle.ts"), "utf8");
    expect(battle).toMatch(/\.cc-hud-top[^\n]*env\(safe-area-inset-top/);
    expect(battle).toMatch(/\.cc-hud-bottom[^\n]*env\(safe-area-inset-bottom/);
    const kit = readFileSync(join(REPO_ROOT, "apps-games/web-kit/src/ui/styles.ts"), "utf8");
    expect(kit).toContain("env(safe-area-inset-top");
  });
});

describe("scripts", () => {
  it("regenerates assets and the Xcode project from scripts, never by hand", () => {
    const pkg = JSON.parse(readFileSync(join(APP_DIR, "package.json"), "utf8")) as {
      scripts: Record<string, string>;
    };
    expect(pkg.scripts["cap:sync"]).toBe("vite build && cap sync");
    expect(pkg.scripts["brand:assets"]).toContain("capacitor-assets generate --android --ios");
    expect(pkg.scripts["ios:project"]).toContain("xcodegen generate");
  });
});
