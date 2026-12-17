import { posix } from "node:path";
import { FORBIDDEN_HOSTS, PORTALS, type PortalId } from "./portals";

export interface BundleEntry {
  readonly path: string;
  readonly size: number;
  /** The text of an `.html`, `.css`, `.js` or `.json` file; empty for the rest. */
  readonly content: string;
}

export interface Validation {
  readonly errors: string[];
  readonly warnings: string[];
}

const PLAIN_SEGMENT = /^[A-Za-z0-9._-]+$/;
const TEXT_FILE = /\.(?:html|css|m?js|json)$/i;

export const isTextFile = (path: string): boolean => TEXT_FILE.test(path);

/** The paths a file refers to, as written. Remote URLs are returned too, so the caller can reject them. */
const references = (path: string, content: string): string[] => {
  const found: string[] = [];
  const add = (pattern: RegExp): void => {
    for (const match of content.matchAll(pattern)) if (match[1]) found.push(match[1]);
  };
  if (path.endsWith(".html")) add(/(?:src|href|poster)\s*=\s*["']([^"']+)["']/gi);
  if (path.endsWith(".css")) {
    add(/url\(\s*["']?([^"')]+)["']?\s*\)/gi);
    add(/@import\s+["']([^"']+)["']/gi);
  }
  if (/\.m?js$/.test(path)) {
    add(/(?:\bfrom\s*|\bimport\s*\(\s*|new URL\(\s*)["'](\.{0,2}\/[^"']+)["']/g);
    // A root-absolute asset path (`"/assets/x.png"`) breaks under a CDN sub-path.
    add(
      /["'`](\/(?!\/)[^"'`\s]+\.(?:html|m?js|css|json|wasm|woff2?|png|jpe?g|svg|webp|gif|mp3|wav|ogg))["'`]/gi,
    );
  }
  return found;
};

/** The file a relative reference points at, or null for data URLs and anchors. Throws for the unusable ones. */
const resolveLocal = (from: string, reference: string, sdkUrl: string | null): string | null => {
  const value = reference.trim();
  if (!value || value.startsWith("#") || /^(?:data|blob|mailto|tel):/i.test(value)) return null;
  if (/^(?:https?:)?\/\//i.test(value)) {
    if (value === sdkUrl) return null;
    throw new Error(`${from}: outside link ${value}`);
  }
  if (/^[a-z][a-z\d+.-]*:/i.test(value)) throw new Error(`${from}: unsupported reference ${value}`);
  if (value.startsWith("/") || value.startsWith("\\")) {
    throw new Error(`${from}: absolute path ${value} (portals serve the game from a sub-path)`);
  }
  const pathname = decodeURIComponent(value.split(/[?#]/, 1)[0] ?? "");
  const target = posix.normalize(posix.join(posix.dirname(from), pathname || "index.html"));
  if (target === ".." || target.startsWith("../"))
    throw new Error(`${from}: ${value} leaves the bundle`);
  // A folder URL ("assets/") makes itch.io answer 403.
  if (pathname.endsWith("/")) throw new Error(`${from}: ${value} points at a folder`);
  return target;
};

const headOf = (html: string): string => /<head\b[^>]*>([\s\S]*?)<\/head>/i.exec(html)?.[1] ?? "";

const checkIndex = (portal: PortalId, html: string, errors: string[]): void => {
  const sdkUrl = PORTALS[portal].sdkUrl;
  const scripts = [...headOf(html).matchAll(/<script\b[^>]*>/gi)].map((match) => match[0]);
  if (sdkUrl === null) {
    if (scripts.some((tag) => /\bsrc\s*=\s*["']https?:/i.test(tag))) {
      errors.push("index.html loads a script from another site");
    }
    return;
  }
  const first = scripts[0];
  if (!first?.includes(`src="${sdkUrl}"`)) {
    errors.push(`index.html must load ${sdkUrl} as the first script in <head>`);
    return;
  }
  if (/\b(?:async|defer)\b|type\s*=\s*["']module["']/i.test(first)) {
    errors.push("the SDK script must load plainly (no async, defer or module)");
  }
  const others = scripts.slice(1).filter((tag) => /\bsrc\s*=\s*["']https?:/i.test(tag));
  if (others.length > 0) errors.push(`index.html loads another remote script: ${others[0]}`);
};

/** Everything that decides whether a portal accepts this build, from its own documented limits. */
export const validateEntries = (portal: PortalId, entries: readonly BundleEntry[]): Validation => {
  const spec = PORTALS[portal];
  const errors: string[] = [];
  const warnings: string[] = [];
  const byPath = new Map(entries.map((entry) => [entry.path, entry]));
  if (byPath.size !== entries.length) errors.push("duplicate file names in the bundle");

  const index = byPath.get("index.html");
  if (!index) errors.push("index.html must be at the root of the ZIP");
  else checkIndex(portal, index.content, errors);
  if (spec.extraFile) {
    const extra = byPath.get(spec.extraFile);
    if (!extra) errors.push(`${spec.extraFile} must be next to index.html`);
    else {
      try {
        const parsed: unknown = JSON.parse(extra.content);
        if (typeof parsed !== "object" || parsed === null || Array.isArray(parsed)) {
          errors.push(`${spec.extraFile} must hold a JSON object`);
        }
      } catch {
        errors.push(`${spec.extraFile} is not valid JSON`);
      }
    }
  }

  const { limits } = spec;
  if (limits.maxFiles !== null && entries.length > limits.maxFiles) {
    errors.push(`${entries.length} files; ${spec.name} allows ${limits.maxFiles}`);
  }
  const total = entries.reduce((sum, entry) => sum + entry.size, 0);
  if (total > limits.maxTotalBytes)
    errors.push(`${total} bytes in all; the limit is ${limits.maxTotalBytes}`);

  for (const entry of entries) {
    const { path } = entry;
    const segments = path.split("/");
    if (
      path.startsWith("/") ||
      path.includes("\\") ||
      segments.some((s) => s === "." || s === ".." || s === "")
    ) {
      errors.push(`unusable path: ${path}`);
    }
    if (limits.plainNames && segments.some((segment) => !PLAIN_SEGMENT.test(segment))) {
      errors.push(`${spec.name} allows only letters, digits, "_", "-" and "." in names: ${path}`);
    }
    if (limits.maxPathChars !== null && path.length > limits.maxPathChars) {
      errors.push(`path longer than ${limits.maxPathChars} characters: ${path}`);
    }
    if (limits.maxFileBytes !== null && entry.size > limits.maxFileBytes) {
      errors.push(`file over ${limits.maxFileBytes} bytes: ${path}`);
    }
    if (limits.warnFileBytes !== null && entry.size > limits.warnFileBytes) {
      warnings.push(
        `${path} is ${entry.size} bytes; ${spec.name} asks for files under ${limits.warnFileBytes}`,
      );
    }
    if (
      /(?:^|\/)(?:sw\.js|service-worker\.js|manifest\.webmanifest)$|\.map$|\.DS_Store$|__MACOSX/.test(
        path,
      )
    ) {
      errors.push(`must not ship: ${path} (no service worker, source maps or Finder files)`);
    }
    // Hidden files and key material have no place in an upload: .git, .env, .DS_Store, *.pem, *.key.
    if (
      segments.some((segment) => segment.startsWith(".") && segment !== "." && segment !== "..")
    ) {
      errors.push(`hidden file or folder: ${path}`);
    }
    if (/\.(?:pem|key)$/i.test(path) || segments.some((segment) => /^\.env/i.test(segment))) {
      errors.push(`secret or key file: ${path}`);
    }
    if (!isTextFile(path)) continue;
    for (const reference of references(path, entry.content)) {
      try {
        const target = resolveLocal(path, reference, spec.sdkUrl);
        if (target !== null && !byPath.has(target))
          errors.push(`${path}: missing file ${reference}`);
      } catch (error) {
        errors.push(error instanceof Error ? error.message : String(error));
      }
    }
    if (/\.(?:m?js|html)$/i.test(path)) {
      for (const host of FORBIDDEN_HOSTS) {
        if (entry.content.includes(host)) errors.push(`${path} mentions ${host}`);
      }
      if (entry.content.includes("serviceWorker")) errors.push(`${path} uses a service worker`);
      // YouTube Playables reviewers reject games that read the player's locale from the browser.
      if (portal === "youtube" && entry.content.includes("navigator.language")) {
        errors.push(`${path} reads navigator.language (YouTube Playables does not allow it)`);
      }
    }
  }
  return { errors, warnings };
};
