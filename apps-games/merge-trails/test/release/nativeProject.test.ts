import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { GAME_TITLE } from "../../src/brand";
import { ANDROID_DIR, APP_DIR, IOS_APP_DIR, REPO_ROOT } from "./paths";

const read = (path: string): string => readFileSync(path, "utf8");
const BUNDLE_ID = "app.w3dev.mergetrails";

describe("iOS project (XcodeGen)", () => {
  const spec = read(join(IOS_APP_DIR, "project.yml"));
  const info = read(join(IOS_APP_DIR, "App", "Info.plist"));

  it("keeps every build setting in project.yml", () => {
    expect(spec).toContain(`PRODUCT_BUNDLE_IDENTIFIER: ${BUNDLE_ID}`);
    expect(spec).toContain("DEVELOPMENT_TEAM: 54GU9HH6YU");
    expect(spec).toContain("CODE_SIGN_STYLE: Automatic");
    expect(spec).toContain('MARKETING_VERSION: "1.0.0"');
    expect(spec).toContain('CURRENT_PROJECT_VERSION: "1"');
    expect(spec).toContain("CODE_SIGN_ENTITLEMENTS: App/App.entitlements");
    expect(spec).toContain("App/PrivacyInfo.xcprivacy");
    expect(spec).not.toMatch(/chess/i);
  });

  it("generates a project with the same settings and is not hand-edited", () => {
    const project = read(join(IOS_APP_DIR, "App.xcodeproj", "project.pbxproj"));
    expect(project).toContain(`PRODUCT_BUNDLE_IDENTIFIER = ${BUNDLE_ID};`);
    expect(project).toContain("DEVELOPMENT_TEAM = 54GU9HH6YU;");
    expect(project).toContain("MARKETING_VERSION = 1.0.0;");
    expect(project).toContain("CURRENT_PROJECT_VERSION = 1;");
    expect(project).toContain("PrivacyInfo.xcprivacy");
    expect(project).not.toMatch(/chess/i);
  });

  it("is portrait only, named from brand.ts and exports no encryption paperwork", () => {
    expect(info).toContain(`<string>${GAME_TITLE}</string>`);
    const iphone = /UISupportedInterfaceOrientations<\/key>\s*<array>([\s\S]*?)<\/array>/.exec(
      info,
    );
    expect(iphone?.[1]).toContain("UIInterfaceOrientationPortrait");
    expect(iphone?.[1]).not.toContain("Landscape");
    expect(info).toMatch(/ITSAppUsesNonExemptEncryption<\/key>\s*<false\/>/);
  });

  it("has the Google reversed client id as a placeholder URL scheme", () => {
    expect(info).toContain("com.googleusercontent.apps.REPLACE_WITH_REVERSED_CLIENT_ID");
    expect(info).not.toMatch(/apps\.\d{6,}-/);
  });

  it("has the Sign in with Apple entitlement", () => {
    const entitlements = read(join(IOS_APP_DIR, "App", "App.entitlements"));
    expect(entitlements).toContain("com.apple.developer.applesignin");
  });

  it("commits only the Firebase plist template, with no real ids", () => {
    const template = read(join(IOS_APP_DIR, "App", "GoogleService-Info.plist.template"));
    expect(template).toContain(`<string>${BUNDLE_ID}</string>`);
    expect(template).toContain("YOUR_IOS_CLIENT_ID");
    expect(template).not.toMatch(/\d{9,}-/);
    expect(existsSync(join(IOS_APP_DIR, "App", "GoogleService-Info.plist"))).toBe(false);
    expect(read(join(REPO_ROOT, ".gitignore"))).toContain("**/GoogleService-Info.plist");
  });

  it("has the generated icon and splash sets", () => {
    const icons = join(IOS_APP_DIR, "App", "Assets.xcassets");
    expect(existsSync(join(icons, "AppIcon.appiconset", "AppIcon-512@2x.png"))).toBe(true);
    for (const scale of ["1x", "2x", "3x"]) {
      expect(
        existsSync(join(icons, "Splash.imageset", `Default@${scale}~universal~anyany.png`)),
      ).toBe(true);
      expect(
        existsSync(join(icons, "Splash.imageset", `Default@${scale}~universal~anyany-dark.png`)),
      ).toBe(true);
    }
  });
});

describe("Android project", () => {
  it("uses the bundle id, version 1.0.0 (1) and portrait", () => {
    const gradle = read(join(ANDROID_DIR, "app", "build.gradle"));
    expect(gradle).toContain(`namespace = "${BUNDLE_ID}"`);
    expect(gradle).toContain(`applicationId "${BUNDLE_ID}"`);
    expect(gradle).toContain("versionCode 1");
    expect(gradle).toContain('versionName "1.0.0"');
    const manifest = read(join(ANDROID_DIR, "app", "src", "main", "AndroidManifest.xml"));
    expect(manifest).toContain('android:screenOrientation="portrait"');
    expect(manifest).toContain("android.permission.INTERNET");
    expect(manifest.match(/uses-permission/g)).toHaveLength(1);
  });

  it("has the activity in the right package and the name from brand.ts", () => {
    const activity = join(ANDROID_DIR, "app/src/main/java/app/w3dev/mergetrails/MainActivity.java");
    expect(read(activity)).toContain(`package ${BUNDLE_ID};`);
    expect(read(join(ANDROID_DIR, "app/src/main/res/values/strings.xml"))).toContain(
      `<string name="app_name">${GAME_TITLE}</string>`,
    );
  });

  it("has the adaptive icon layers and both splash themes", () => {
    const res = join(ANDROID_DIR, "app", "src", "main", "res");
    expect(existsSync(join(res, "mipmap-xxxhdpi", "ic_launcher_foreground.png"))).toBe(true);
    expect(existsSync(join(res, "mipmap-anydpi-v26", "ic_launcher.xml"))).toBe(true);
    expect(existsSync(join(res, "drawable-port-xxxhdpi", "splash.png"))).toBe(true);
    expect(existsSync(join(res, "drawable-port-night-xxxhdpi", "splash.png"))).toBe(true);
  });

  it("does not commit Firebase config or signing material", () => {
    expect(existsSync(join(ANDROID_DIR, "app", "google-services.json"))).toBe(false);
    expect(read(join(REPO_ROOT, ".gitignore"))).toContain("**/google-services.json");
  });
});

describe("Capacitor wiring", () => {
  it("syncs through cap:sync and brands through brand:assets", () => {
    const pkg = JSON.parse(read(join(APP_DIR, "package.json"))) as {
      scripts: Record<string, string>;
    };
    expect(pkg.scripts["cap:sync"]).toBe("vite build && cap sync");
    expect(pkg.scripts["brand:assets"]).toContain("capacitor-assets generate --android --ios");
    expect(pkg.scripts["ios:project"]).toContain("xcodegen generate");
  });
});
