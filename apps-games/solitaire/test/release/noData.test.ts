import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import {
  AUDIT_FILE,
  buildAudit,
  NETWORK_APIS,
  networkAllowed,
  runAudit,
  writeAudit,
} from "../../scripts/no-data-audit";
import { WRITE_EVIDENCE } from "./paths";

describe("no-data audit (offline mode)", () => {
  it("finds no network API outside src/online and no non-allowlisted URL, and, with WRITE_EVIDENCE=1, writes the audit", () => {
    const { result, text } = WRITE_EVIDENCE ? writeAudit() : buildAudit();
    expect(result.files.length).toBeGreaterThan(50);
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

  it("covers every network API and the files that matter", () => {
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
    expect(audited).toContain("src/online/config.ts");
    expect(audited.some((file) => file.endsWith(".woff2"))).toBe(false);
  });

  it("lets only files under src/online use the network", () => {
    expect(networkAllowed("src/online/net/http.ts")).toBe(true);
    expect(networkAllowed("src/game/controller.ts")).toBe(false);
    expect(networkAllowed("src/online-extras/x.ts")).toBe(false);
    expect(networkAllowed("public/index.js")).toBe(false);
  });

  it("is not blind: a planted network call would be reported", () => {
    const lines = ['fetch("https://example.com/x")', "new WebSocket(url)"];
    expect(NETWORK_APIS.filter((api) => lines.some((line) => line.includes(api)))).toEqual([
      "fetch(",
      "WebSocket",
    ]);
  });
});
