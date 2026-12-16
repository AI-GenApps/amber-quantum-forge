/**
 * Source for `desktop-guards.cjs`, a dependency-free (no `electron` import) module that holds the
 * wrapper's security and shortcut logic so it can be unit-tested outside Electron.
 */
export function buildDesktopGuardsSource(): string {
  return `"use strict";

function isQuitShortcut(input, platform) {
  if (!input || input.type !== "keyDown" || String(input.key).toLowerCase() !== "q") return false;
  return platform === "darwin" ? Boolean(input.meta) : Boolean(input.control);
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
  isQuitShortcut,
  isAppUrl,
  isAllowedNavigation,
  isTrustedSender,
  registerIpcHandlers,
};
`;
}
