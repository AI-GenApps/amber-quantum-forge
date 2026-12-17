import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import {
  AUDIT_FILE,
  buildAudit,
  NETWORK_APIS,
  networkAllowed,
  runAudit,
  scaffoldDependencies,
  URL_ALLOWLIST,
  writeAudit,
} from "../../scripts/no-data-audit";
import { APP_DIR, WRITE_EVIDENCE } from "./paths";

const read = (...parts: string[]) =>
  JSON.parse(readFileSync(join(APP_DIR, ...parts), "utf8")) as {
    dependencies: Record<string, string>;
    devDependencies: Record<string, string>;
  };

describe("no-data audit", () => {
  it("finds no network API and no non-allowlisted URL, and, with WRITE_EVIDENCE=1, writes no-data-audit.txt", () => {
    const { result, text } = WRITE_EVIDENCE ? writeAudit() : buildAudit();
    expect(result.files.length).toBeGreaterThan(100);
    expect(result.apiUses).toEqual([]);
    expect(result.badUrls).toEqual([]);
    expect(text).toContain("Network API uses outside src/online/: 0");
    expect(result.onlineApiUses.length).toBeGreaterThan(0);
    expect(result.onlineApiUses.every((use) => use.file.startsWith("src/online/"))).toBe(true);
    expect(text).toContain("Non-allowlisted URLs: 0");
    expect(text).toContain("Result: PASS");
    // The committed audit file is only compared when it was just regenerated (WRITE_EVIDENCE=1).
    if (WRITE_EVIDENCE) expect(readFileSync(AUDIT_FILE, "utf8")).toBe(text);
  });

  it("covers every API of the spec and the files that matter", () => {
    expect(NETWORK_APIS).toEqual([
      "fetch(",
      "XMLHttpRequest",
      "WebSocket",
      "EventSource",
      "sendBeacon",
      "navigator.geolocation",
      "importScripts",
    ]);
    const audited = runAudit().files;
    expect(audited).toContain("src/main.tsx");
    expect(audited).toContain("index.html");
    expect(audited).toContain("src/qa/devParams.ts");
    expect(audited.some((file) => file.startsWith("public/audio/LICENSES/"))).toBe(true);
    expect(audited.some((file) => file.endsWith(".woff2"))).toBe(false);
  });

  it("lets only files under src/online use the network", () => {
    expect(networkAllowed("src/online/net/http.ts")).toBe(true);
    expect(networkAllowed("src/game/controller.ts")).toBe(false);
    expect(networkAllowed("src/online-extras/x.ts")).toBe(false);
    expect(networkAllowed("public/index.js")).toBe(false);
  });

  it("is not blind: a planted network call and URL would be reported", () => {
    const lines = ['fetch("https://example.com/x")', "new WebSocket(url)"];
    const hits = NETWORK_APIS.filter((api) => lines.some((line) => line.includes(api)));
    expect(hits).toEqual(["fetch(", "WebSocket"]);
  });

  it("allows the relay host inside src/online only", () => {
    const rule = URL_ALLOWLIST.find((candidate) => candidate.name.startsWith("match relay host"));
    expect(rule).toBeDefined();
    const url = "wss://relay.zyberstudio.com/v1/ws";
    expect(rule?.allows("src/online/net/relay-grant.ts", url)).toBe(true);
    expect(rule?.allows("src/screens/Home.tsx", url)).toBe(false);
    expect(rule?.allows("src/online/net/relay-grant.ts", "wss://evil.example/v1/ws")).toBe(false);
    expect(
      rule?.allows("src/online/net/relay-grant.ts", "wss://relay.zyberstudio.com.evil.test"),
    ).toBe(false);
  });

  it("keeps the relay address out of the source: the client reads it from the API's config", () => {
    const { allowedUrls } = runAudit();
    expect(allowedUrls.filter((entry) => /relay/i.test(entry.url))).toEqual([]);
  });

  it("keeps the exact dependency set of the scaffold", () => {
    const pkg = read("package.json");
    expect(pkg.dependencies).toEqual({
      "@capacitor-firebase/authentication": "8.7.0",
      "@capacitor/android": "8.5.3",
      "@capacitor/app": "8.1.2",
      "@capacitor/core": "8.5.3",
      "@capacitor/haptics": "8.0.2",
      "@capacitor/ios": "8.5.3",
      "@capacitor/preferences": "8.0.1",
      "@capacitor/screen-orientation": "8.0.2",
      "@capacitor/share": "8.0.3",
      "@capacitor/status-bar": "8.0.4",
      "@web-games/chess-core": "workspace:*",
      "@web-games/chess-engine": "workspace:*",
      "@web-games/kit": "workspace:*",
      firebase: "12.12.0",
      preact: "11.0.1",
    });
    expect(pkg.devDependencies).toEqual({
      "@capacitor/assets": "3.0.5",
      "@capacitor/cli": "8.5.3",
      "@playwright/test": "1.66.0",
      "@types/node": "20.19.43",
      "happy-dom": "21.0.1",
      sharp: "0.35.3",
      typescript: "5.9.3",
      vite: "8.3.4",
      vitest: "5.0.5",
    });
    const core = JSON.parse(
      readFileSync(join(APP_DIR, "..", "chess-core", "package.json"), "utf8"),
    ) as { dependencies?: Record<string, string>; devDependencies: Record<string, string> };
    expect(core.dependencies).toBeUndefined();
    expect(Object.keys(core.devDependencies).sort()).toEqual([
      "@types/node",
      "typescript",
      "vitest",
    ]);
    expect(scaffoldDependencies().match).toBe(true);
  });
});
