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

module.exports = { isQuitShortcut };
`;
}
