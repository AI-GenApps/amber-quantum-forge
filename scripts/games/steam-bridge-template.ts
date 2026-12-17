export function buildSteamBridgeSource(): string {
  return `"use strict";

const fs = require("node:fs");
const path = require("node:path");

function sanitizeKey(name) {
  const cleaned = String(name).replace(/[^a-zA-Z0-9._-]/g, "_");
  if (!cleaned || cleaned === "." || cleaned === "..") {
    throw new Error("Invalid cloud file key");
  }
  return cleaned;
}

function createSteamBridge(appId, fallbackDir) {
  let client = null;
  let mode = "offline-fallback";
  let lastError = null;

  try {
    const steamworks = require("steamworks.js");
    client = steamworks.init(appId);
    mode = "steamworks";
  } catch (error) {
    lastError = error instanceof Error ? error.message : String(error);
  }

  const cloudDir = path.join(fallbackDir, "cloud");
  const achievementsFile = path.join(fallbackDir, "achievements.json");

  function ensureFallbackDir() {
    fs.mkdirSync(cloudDir, { recursive: true });
  }

  function readLocalAchievements() {
    try {
      const raw = fs.readFileSync(achievementsFile, "utf8");
      const parsed = JSON.parse(raw);
      return Array.isArray(parsed) ? parsed.filter((item) => typeof item === "string") : [];
    } catch {
      return [];
    }
  }

  return {
    getStatus() {
      const playerName =
        client && client.localplayer && typeof client.localplayer.getName === "function"
          ? client.localplayer.getName()
          : null;
      return {
        appId,
        mode,
        steamAvailable: mode === "steamworks",
        playerName,
        fallbackReason: lastError,
      };
    },
    unlockAchievement(id) {
      const key = sanitizeKey(id);
      if (client && client.achievement && typeof client.achievement.activate === "function") {
        return Boolean(client.achievement.activate(key));
      }
      ensureFallbackDir();
      const existing = new Set(readLocalAchievements());
      existing.add(key);
      fs.writeFileSync(achievementsFile, JSON.stringify([...existing], null, 2));
      return true;
    },
    cloudRead(name) {
      const key = sanitizeKey(name);
      if (client && client.cloud && typeof client.cloud.readFile === "function") {
        try {
          return client.cloud.readFile(key);
        } catch {
          return null;
        }
      }
      const filePath = path.join(cloudDir, key);
      if (!fs.existsSync(filePath)) return null;
      return fs.readFileSync(filePath, "utf8");
    },
    cloudWrite(name, content) {
      const key = sanitizeKey(name);
      const data = String(content);
      if (client && client.cloud && typeof client.cloud.writeFile === "function") {
        return Boolean(client.cloud.writeFile(key, data));
      }
      ensureFallbackDir();
      fs.writeFileSync(path.join(cloudDir, key), data, "utf8");
      return true;
    },
    cloudDelete(name) {
      const key = sanitizeKey(name);
      if (client && client.cloud && typeof client.cloud.deleteFile === "function") {
        return Boolean(client.cloud.deleteFile(key));
      }
      const filePath = path.join(cloudDir, key);
      if (!fs.existsSync(filePath)) return false;
      fs.unlinkSync(filePath);
      return true;
    },
    activateOverlay(dialog) {
      const targetDialog = typeof dialog === "string" && dialog.length > 0 ? dialog : "Friends";
      if (client && client.overlay && typeof client.overlay.activateDialog === "function") {
        client.overlay.activateDialog(targetDialog);
        return true;
      }
      return false;
    },
  };
}

module.exports = { createSteamBridge };
`;
}

export function buildPreloadSource(): string {
  return `"use strict";

const { contextBridge, ipcRenderer } = require("electron");

contextBridge.exposeInMainWorld("steamDesktop", {
  isDesktop: true,
  getStatus: () => ipcRenderer.invoke("steam:status"),
  unlockAchievement: (id) => ipcRenderer.invoke("steam:unlockAchievement", id),
  cloudRead: (name) => ipcRenderer.invoke("steam:cloudRead", name),
  cloudWrite: (name, content) => ipcRenderer.invoke("steam:cloudWrite", name, content),
  cloudDelete: (name) => ipcRenderer.invoke("steam:cloudDelete", name),
  activateOverlay: (dialog) => ipcRenderer.invoke("steam:activateOverlay", dialog),
  toggleFullscreen: () => ipcRenderer.invoke("desktop:toggleFullscreen"),
  isFullscreen: () => ipcRenderer.invoke("desktop:isFullscreen"),
  quit: () => ipcRenderer.invoke("desktop:quit"),
});
`;
}
