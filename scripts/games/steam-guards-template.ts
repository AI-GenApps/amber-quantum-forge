/**
 * Source for `desktop-guards.cjs`, a dependency-free (no `electron` import) module that holds the
 * wrapper's security and shortcut logic so it can be unit-tested outside Electron.
 */
export function buildDesktopGuardsSource(): string {
  return `"use strict";

const nodePath = require("node:path");
const nodeFs = require("node:fs");

/**
 * Maps an app:// request URL to a file under webRoot. Extensionless paths fall back to index.html
 * (SPA routing); anything else that is missing or escapes webRoot returns null (404).
 */
function resolveWebFile(webRoot, requestUrl) {
  let rawPath;
  try {
    rawPath = decodeURIComponent(new URL(requestUrl).pathname);
  } catch {
    return null;
  }
  const indexFile = nodePath.join(webRoot, "index.html");
  const relativePath = rawPath === "/" ? "index.html" : rawPath.replace(/^\\/+/, "");
  const resolved = nodePath.resolve(webRoot, relativePath);
  if (resolved !== webRoot && !resolved.startsWith(webRoot + nodePath.sep)) {
    return null;
  }
  try {
    if (nodeFs.statSync(resolved).isFile()) return resolved;
  } catch {
    // fall through to the extension check below
  }
  return nodePath.extname(relativePath) === "" ? indexFile : null;
}

function isQuitShortcut(input, platform) {
  if (!input || input.type !== "keyDown" || String(input.key).toLowerCase() !== "q") return false;
  return platform === "darwin" ? Boolean(input.meta) : Boolean(input.control);
}

// Offline bundle: everything loads from app://game. 'wasm-unsafe-eval' is required by WebAssembly
// games (City Drive); inline styles are used by the canvas/UI libraries.
const CONTENT_SECURITY_POLICY = [
  "default-src 'self'",
  "script-src 'self' 'wasm-unsafe-eval'",
  "style-src 'self' 'unsafe-inline'",
  "img-src 'self' data: blob:",
  "media-src 'self' data: blob:",
  "font-src 'self' data:",
  "connect-src 'self' data: blob:",
  "worker-src 'self' blob:",
  "object-src 'none'",
  "base-uri 'none'",
  "form-action 'none'",
  "frame-ancestors 'none'",
].join("; ");

function denyPermissionRequest(_webContents, _permission, callback) {
  callback(false);
}

function denyPermissionCheck() {
  return false;
}

const APP_ORIGIN_PREFIX = "app://game/";

function isAppUrl(url) {
  return typeof url === "string" && url.startsWith(APP_ORIGIN_PREFIX);
}

function isAllowedNavigation(url) {
  return isAppUrl(url);
}

function isTrustedSender(event) {
  return Boolean(event && event.senderFrame && isAppUrl(event.senderFrame.url));
}

/**
 * Registers each IPC channel so that untrusted frames are rejected and handler errors never
 * reject into the renderer. \`table\` maps channel -> { fallback, run(...args) }.
 */
function registerIpcHandlers(ipcMain, table, log) {
  for (const [channel, { fallback, run }] of Object.entries(table)) {
    ipcMain.handle(channel, async (event, ...args) => {
      if (!isTrustedSender(event)) {
        log("blocked IPC from untrusted frame: " + channel);
        return fallback;
      }
      try {
        return await run(...args);
      } catch (error) {
        log("IPC handler failed: " + channel + ": " + (error instanceof Error ? error.message : String(error)));
        return fallback;
      }
    });
  }
}

module.exports = {
  CONTENT_SECURITY_POLICY,
  denyPermissionCheck,
  denyPermissionRequest,
  isQuitShortcut,
  resolveWebFile,
  isAppUrl,
  isAllowedNavigation,
  isTrustedSender,
  registerIpcHandlers,
};
`;
}
