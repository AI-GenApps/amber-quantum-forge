import assert from "node:assert/strict";
import { readdirSync, readFileSync } from "node:fs";

const ios = readFileSync("ios/App/project.yml", "utf8");
const android = readFileSync("android/app/build.gradle", "utf8");
const [target, mode] = process.argv.slice(2);
const roots = {
  android: "android/app/src/main/assets/public",
  ios: "ios/App/App/public",
  dist: "dist",
};
const dir = roots[target];
assert(dir && ["offline", "staging", "production"].includes(mode));
const read = (path) => JSON.parse(readFileSync(path, "utf8"));
const meta = read(dir + "/mobile.json");
const release = read("release.json");
assert.equal(meta.mode, mode);
assert.equal(meta.origin, mode === "offline" ? "" : release[mode]);
assert.equal(meta.version, release.version);
assert.equal(meta.build, release.build);
assert(
  ios.includes("CURRENT_PROJECT_VERSION: " + JSON.stringify(String(meta.build))) &&
    ios.includes("MARKETING_VERSION: " + JSON.stringify(meta.version)) &&
    ios.includes("PRODUCT_BUNDLE_IDENTIFIER: " + release.appId),
);
assert(
  android.includes("versionCode " + meta.build + "\n") &&
    android.includes("versionName " + JSON.stringify(meta.version)) &&
    android.includes("applicationId " + JSON.stringify(release.appId)),
);
assert.equal(
  readFileSync("ios/App/App/Assets.xcassets/AppIcon.appiconset/AppIcon-512@2x.png")[25],
  2,
);
assert.equal(new Set(meta.games).size, meta.origin ? 114 : 107);
assert.equal(meta.games.length, meta.origin ? 114 : 107);
assert.equal(meta.quick.length, meta.origin ? 89 : 0);
assert.equal(meta.group.length, meta.origin ? 114 : 0);
assert(meta.group.every((g) => meta.games.includes(g)));
assert(meta.quick.every((g) => meta.group.includes(g)));
assert(!meta.games.includes("poker"));
assert.equal(meta.games.includes("sketch-guess"), !!meta.origin);
assert.equal(meta.games.includes("quiz-night"), !!meta.origin);
assert.equal(meta.games.includes("crazy-eights"), !!meta.origin);
assert.equal(meta.games.includes("housie"), !!meta.origin);
assert.equal(meta.games.includes("ludo"), !!meta.origin);
assert.equal(meta.games.includes("impostor"), !!meta.origin);
assert.equal(meta.games.includes("charades"), !!meta.origin);
const files = readdirSync("dist", { recursive: true, withFileTypes: true }).filter((f) =>
  f.isFile(),
);
assert(files.length > 107);
let code = "";
for (const f of files) {
  const source = f.parentPath + "/" + f.name;
  const path = dir + source.slice(4);
  const bytes = readFileSync(path);
  assert(bytes.equals(readFileSync(source)), path);
  assert(!f.name.includes("poker"), path);
  if (f.name.endsWith(".js")) code += bytes.toString();
}
assert(!/Midnight Hold|Before the flop|Raise amount|posthog-js/.test(code));
if (meta.origin) assert(code.includes(meta.origin));
if (target !== "dist") {
  const config = read(dir + "/../capacitor.config.json");
  assert.equal(config.appId, release.appId);
  assert.equal(config.loggingBehavior, "none");
  assert.equal(config.server.hostname, "thumbfoolery.localhost");
  assert(!config.server.url);
}
console.log(target, mode, files.length, "files match ·", meta.games.length, "eligible games");
