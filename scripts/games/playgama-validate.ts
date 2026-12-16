import { posix } from "node:path";
import { PLAYGAMA_BRIDGE_URL, PLAYGAMA_CONFIG_FILE } from "./playgama-vite.mjs";

const MAX_BUNDLE_SIZE = 300 * 1024 * 1024;
const VALID_SEGMENT = /^[A-Za-z0-9._-]+$/;

export interface PlaygamaBundleEntry {
  readonly path: string;
  readonly size: number;
  readonly content: string;
}

function localReference(from: string, reference: string): string | null {
  const value = reference.trim();
  if (!value || value.startsWith("#") || /^(data|blob|mailto|tel):/i.test(value)) return null;
  if (/^https?:\/\//i.test(value)) {
    if (value === PLAYGAMA_BRIDGE_URL) return null;
    throw new Error(`External bundle reference is not allowed: ${value}`);
  }
  if (/^[a-z][a-z\d+.-]*:/i.test(value)) throw new Error(`Unsupported bundle reference: ${value}`);
  if (value.startsWith("/") || value.startsWith("\\")) {
    throw new Error(`Bundle paths must be relative: ${from} -> ${value}`);
  }
  const pathname = decodeURIComponent(value.split(/[?#]/, 1)[0] ?? "");
  const sourceDirectory = posix.dirname(from);
  const target = pathname.endsWith("/")
    ? posix.normalize(posix.join(sourceDirectory, pathname, "index.html"))
    : posix.normalize(posix.join(sourceDirectory, pathname || "index.html"));
  if (target === ".." || target.startsWith("../")) {
    throw new Error(`Bundle path escapes its root: ${from} -> ${value}`);
  }
  return target;
}

function references(path: string, content: string): string[] {
  const matches: string[] = [];
  const patterns = path.endsWith(".html")
    ? [/(?:src|href|poster)\s*=\s*["']([^"']+)["']/gi]
    : path.endsWith(".css")
      ? [/url\(\s*["']?([^"')]+)["']?\s*\)/gi, /@import\s+["']([^"']+)["']/gi]
      : /\.(?:m?js)$/.test(path)
        ? [/(?:\bfrom\s*|\bimport\s*\(\s*|new URL\(\s*|\bfetch\(\s*|\bAudio\(\s*)["']([^"']+)["']/g]
        : [];
  for (const pattern of patterns) {
    for (const match of content.matchAll(pattern)) {
      if (match[1]) matches.push(match[1]);
    }
  }
  if (/\.(?:m?js|css|html)$/i.test(path)) {
    for (const match of content.matchAll(
      /(["'`])\/(?!\/)([^"'`\s]+\.(?:html|m?js|css|json|wasm|woff2?|ttf|otf|png|jpe?g|svg|webp|gif|mp3|wav|ogg))(?:[?#][^"'`]*)?\1/gi,
    )) {
      matches.push(`/${match[2]}`);
    }
  }
  return matches;
}

export function validateEntryPath(path: string): string | null {
  const trimmed = path.endsWith("/") ? path.slice(0, -1) : path;
  const segments = trimmed.split("/");
  if (
    !trimmed ||
    path.startsWith("/") ||
    path.includes("\\") ||
    segments.some((segment) => segment === "." || segment === ".." || !VALID_SEGMENT.test(segment))
  ) {
    return `Unsupported bundle path (Latin characters only): ${path}`;
  }
  return null;
}

/** Source maps and hidden files (.env, .DS_Store, ...) must never ship to the platform. */
function forbiddenFileError(path: string): string | null {
  const segments = path.split("/").filter((segment) => segment.length > 0);
  if (segments.some((segment) => segment.startsWith("."))) {
    return `Hidden files and directories are forbidden in the bundle: ${path}`;
  }
  if (/\.map$/i.test(path)) return `Source maps are forbidden in the bundle: ${path}`;
  return null;
}

function validateIndexHtml(html: string): string[] {
  const errors: string[] = [];
  const headMatch = html.match(/<head\b[^>]*>([\s\S]*?)<\/head>/i);
  const head = headMatch?.[1] ?? "";
  const escaped = PLAYGAMA_BRIDGE_URL.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  const bridgeTag = new RegExp(`<script\\b[^>]*src\\s*=\\s*["']${escaped}["'][^>]*>`, "i");
  const bridgeMatch = head.match(bridgeTag);
  if (!bridgeMatch || bridgeMatch.index === undefined) {
    errors.push(`index.html must load ${PLAYGAMA_BRIDGE_URL} in <head>`);
    return errors;
  }
  if (/\b(?:async|defer|type\s*=\s*["']module["'])\b/i.test(bridgeMatch[0])) {
    errors.push("Playgama Bridge script must load synchronously without async, defer, or module");
  }
  const moduleIndex = html.search(/<script\b[^>]*type\s*=\s*["']module["']/i);
  const bridgeAbsoluteIndex = html.indexOf(bridgeMatch[0]);
  if (moduleIndex !== -1 && bridgeAbsoluteIndex > moduleIndex) {
    errors.push("Playgama Bridge script must appear before module scripts");
  }
  return errors;
}

function validateConfigJson(raw: string): string[] {
  try {
    const parsed: unknown = JSON.parse(raw);
    if (typeof parsed !== "object" || parsed === null || Array.isArray(parsed)) {
      return [`${PLAYGAMA_CONFIG_FILE} must contain a JSON object`];
    }
    return [];
  } catch {
    return [`${PLAYGAMA_CONFIG_FILE} must be valid JSON`];
  }
}

export function validatePlaygamaEntries(entries: readonly PlaygamaBundleEntry[]): void {
  const errors: string[] = [];
  const byPath = new Map(entries.map((entry) => [entry.path, entry]));
  if (!byPath.has("index.html")) errors.push("ZIP must contain index.html at its root");
  if (!byPath.has(PLAYGAMA_CONFIG_FILE)) {
    errors.push(`ZIP must contain ${PLAYGAMA_CONFIG_FILE} at its root`);
  }

  const totalSize = entries.reduce((total, entry) => total + entry.size, 0);
  if (totalSize > MAX_BUNDLE_SIZE) errors.push("Bundle must be at most 300 MiB");

  const indexEntry = byPath.get("index.html");
  if (indexEntry) errors.push(...validateIndexHtml(indexEntry.content));

  const configEntry = byPath.get(PLAYGAMA_CONFIG_FILE);
  if (configEntry) errors.push(...validateConfigJson(configEntry.content));

  for (const entry of entries) {
    const pathError = validateEntryPath(entry.path);
    if (pathError) errors.push(pathError);
    const forbiddenError = forbiddenFileError(entry.path);
    if (forbiddenError) errors.push(forbiddenError);
    if (
      /\.(?:m?js|html)$/i.test(entry.path) &&
      /googletagmanager\.com|google-analytics\.com/i.test(entry.content)
    ) {
      errors.push(`External analytics reference is forbidden: ${entry.path}`);
    }
    for (const reference of references(entry.path, entry.content)) {
      try {
        const target = localReference(entry.path, reference);
        if (target !== null && !byPath.has(target)) {
          errors.push(`Missing bundle reference: ${entry.path} -> ${reference}`);
        }
      } catch (error) {
        errors.push(error instanceof Error ? error.message : String(error));
      }
    }
  }

  if (errors.length > 0) throw new Error(errors.join("\n"));
}
