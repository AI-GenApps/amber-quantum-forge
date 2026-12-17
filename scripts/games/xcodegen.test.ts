import { describe, expect, test } from "bun:test";
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { writeProjectSpec } from "./xcodegen";

function specFor(entitlements: boolean, firebaseConfig = false): string {
  const root = mkdtempSync(join(tmpdir(), "xcodegen-spec-"));
  try {
    mkdirSync(join(root, "ios/Runner"), { recursive: true });
    if (entitlements) writeFileSync(join(root, "ios/Runner/Runner.entitlements"), "<plist/>");
    if (firebaseConfig)
      writeFileSync(join(root, "ios/Runner/GoogleService-Info.plist"), "<plist/>");
    writeProjectSpec(root, "app.w3dev.sample");
    return readFileSync(join(root, "ios/project.yml"), "utf8");
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
}

describe("Xcode project spec", () => {
  test("signs with the game's entitlements file when it has one", () => {
    expect(specFor(true)).toContain("CODE_SIGN_ENTITLEMENTS: Runner/Runner.entitlements");
  });

  test("leaves games without capabilities unchanged", () => {
    expect(specFor(false)).not.toContain("CODE_SIGN_ENTITLEMENTS");
  });

  test("bundles the Firebase config only when the file is present", () => {
    expect(specFor(false, true)).toContain(
      "- path: Runner/GoogleService-Info.plist\n        buildPhase: resources",
    );
    expect(specFor(false)).not.toContain("GoogleService-Info.plist");
  });
});
