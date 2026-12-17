import { mkdirSync, readdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join, relative } from "node:path";
import { fileURLToPath } from "node:url";

const APP_DIR = join(import.meta.dirname, "..");
const REPO_ROOT = join(APP_DIR, "..", "..");

export const AUDIT_FILE = join(
  REPO_ROOT,
  ".agents/resources/2026-12-13/solitaire/M6/no-data-audit.txt",
);

export const NETWORK_APIS: readonly string[] = [
  "fetch(",
  "XMLHttpRequest",
  "WebSocket",
  "EventSource",
  "sendBeacon",
  "navigator.geolocation",
  "importScripts",
];

/**
 * The optional online layer (M5) is the one place allowed to touch the network: only files under
 * this directory may use the APIs above, and only the configured API base may be named. Everything
 * else (the three variants, daily deals, stats, settings) stays network-free.
 */
export const ONLINE_DIR = "src/online/";
export const networkAllowed = (file: string): boolean => file.startsWith(ONLINE_DIR);

const BINARY = /\.(woff2?|mp3|ogg|wav|webp|png|jpe?g|avif|ico|gif)$/i;
const URL_PATTERN = /https?:\/\/[^\s"'`)<>\]]+/g;

export interface UrlRule {
  readonly name: string;
  readonly allows: (file: string, url: string) => boolean;
}

export const URL_ALLOWLIST: readonly UrlRule[] = [
  {
    name: "live backend origin, the default API base of a production build (online layer only)",
    allows: (file, url) =>
      file === `${ONLINE_DIR}config.ts` && url === "https://mobile-games-backend.vercel.app",
  },
  { name: "XML namespace", allows: (_file, url) => url.startsWith("http://www.w3.org/") },
  {
    name: "font licence text (never loaded or executed)",
    allows: (file) => /^public\/fonts\/.*\.(txt|md)$/.test(file),
  },
];

export interface Finding {
  readonly file: string;
  readonly line: number;
  readonly what: string;
}

export interface AuditResult {
  readonly files: string[];
  /** Network API uses outside `src/online/`: must be empty. */
  readonly apiUses: Finding[];
  /** Network API uses inside `src/online/`: allowed, listed for review. */
  readonly onlineApiUses: Finding[];
  readonly badUrls: Finding[];
  readonly allowedUrls: { file: string; url: string; rule: string }[];
}

const list = (dir: string): string[] =>
  readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    const path = join(dir, entry.name);
    return entry.isDirectory() ? list(path) : [path];
  });

export const auditFiles = (): string[] =>
  [...list(join(APP_DIR, "src")), ...list(join(APP_DIR, "public")), join(APP_DIR, "index.html")]
    .filter((file) => !BINARY.test(file) && !/\.test\.tsx?$/.test(file))
    .map((file) => relative(APP_DIR, file))
    .sort();

export const runAudit = (): AuditResult => {
  const files = auditFiles();
  const result: AuditResult = {
    files,
    apiUses: [],
    onlineApiUses: [],
    badUrls: [],
    allowedUrls: [],
  };
  for (const file of files) {
    readFileSync(join(APP_DIR, file), "utf8")
      .split("\n")
      .forEach((text, index) => {
        for (const api of NETWORK_APIS) {
          if (!text.includes(api)) continue;
          (networkAllowed(file) ? result.onlineApiUses : result.apiUses).push({
            file,
            line: index + 1,
            what: api,
          });
        }
        for (const url of text.match(URL_PATTERN) ?? []) {
          const rule = URL_ALLOWLIST.find((candidate) => candidate.allows(file, url));
          if (rule) result.allowedUrls.push({ file, url, rule: rule.name });
          else result.badUrls.push({ file, line: index + 1, what: url });
        }
      });
  }
  return result;
};

export const androidPermissions = (): string[] => {
  const manifest = readFileSync(join(APP_DIR, "android/app/src/main/AndroidManifest.xml"), "utf8");
  return [...manifest.matchAll(/<uses-permission android:name="([^"]+)"/g)].map((m) => m[1] ?? "");
};

export const formatAudit = (result: AuditResult): string => {
  const pass = result.apiUses.length === 0 && result.badUrls.length === 0;
  return [
    "Solitaire no-data audit (offline mode)",
    "======================================",
    "",
    `Scope: apps-games/solitaire/src (tests excluded), public and index.html (${result.files.length} text files; fonts and images are skipped).`,
    "",
    "Network APIs searched for (case-sensitive substrings):",
    ...NETWORK_APIS.map((api) => `  ${api}`),
    "",
    `Network API uses outside ${ONLINE_DIR}: ${result.apiUses.length}`,
    ...result.apiUses.map((f) => `  ${f.file}:${f.line} ${f.what}`),
    "",
    `Network API uses inside ${ONLINE_DIR} (optional sign-in, sync, leaderboard; API base only): ${result.onlineApiUses.length}`,
    ...[...new Set(result.onlineApiUses.map((f) => `  ${f.file} ${f.what}`))].sort(),
    "",
    `Non-allowlisted URLs: ${result.badUrls.length}`,
    ...result.badUrls.map((f) => `  ${f.file}:${f.line} ${f.what}`),
    "",
    `Allowlisted URLs: ${result.allowedUrls.length}`,
    ...[...new Set(result.allowedUrls.map((u) => `  ${u.url} (${u.file}): ${u.rule}`))].sort(),
    "",
    "Notes:",
    "  Offline play (three variants, daily deals, stats, settings) makes zero requests: e2e/offline.spec.ts",
    "  blocks every foreign origin with a default build and checks play, daily and settings.",
    "  The online layer is off unless VITE_API_BASE_URL and the Firebase web config (or the dev fake auth)",
    "  are set, so a default build holds no online entry point.",
    `  Android manifest permissions: ${androidPermissions().join(", ") || "none"} (INTERNET is needed by the optional online layer).`,
    "",
    `Result: ${pass ? "PASS" : "FAIL"}`,
    "",
  ].join("\n");
};

/** Runs the audit and formats the report without touching disk. */
export const buildAudit = (): { result: AuditResult; text: string } => {
  const result = runAudit();
  return { result, text: formatAudit(result) };
};

/** Runs the audit and rewrites the committed evidence file (the CLI below, or tests with WRITE_EVIDENCE=1). */
export const writeAudit = (): { result: AuditResult; text: string } => {
  const { result, text } = buildAudit();
  mkdirSync(dirname(AUDIT_FILE), { recursive: true });
  writeFileSync(AUDIT_FILE, text);
  return { result, text };
};

if (process.argv[1] === fileURLToPath(import.meta.url)) console.log(writeAudit().text);
