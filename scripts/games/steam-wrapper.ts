import { mkdir } from "node:fs/promises";
import { join } from "node:path";
import { buildPreloadSource, buildSteamBridgeSource } from "./steam-bridge-template";
import type { SteamGameTarget } from "./steam-catalog";
import { buildDesktopGuardsSource } from "./steam-guards-template";

export interface SteamWrapperConfig {
  readonly target: SteamGameTarget;
  readonly steamAppId: number;
  readonly version: string;
}

function buildMainSource(config: SteamWrapperConfig): string {
  const { target, steamAppId } = config;
  return `"use strict";

const path = require("node:path");
const fs = require("node:fs");
const { pathToFileURL } = require("node:url");
const { app, BrowserWindow, ipcMain, Menu, net, protocol, session, shell } = require("electron");
const { createSteamBridge } = require("./steam-bridge.cjs");
const guards = require("./desktop-guards.cjs");

const STEAM_APP_ID = ${steamAppId};
const WEB_ROOT = path.join(__dirname, "web");
const WINDOW_CONFIG = ${JSON.stringify(target.defaultWindow)};
const GAME_TITLE = ${JSON.stringify(target.title)};

protocol.registerSchemesAsPrivileged([
  {
    scheme: "app",
    privileges: {
      standard: true,
      secure: true,
      supportFetchAPI: true,
      corsEnabled: true,
      stream: true,
    },
  },
]);

if (!app.requestSingleInstanceLock()) {
  app.quit();
}

function resolveWebFile(requestUrl) {
  const parsed = new URL(requestUrl);
  const rawPath = decodeURIComponent(parsed.pathname);
  const relativePath = rawPath === "/" ? "index.html" : rawPath.replace(/^\\/+/, "");
  const resolved = path.resolve(WEB_ROOT, relativePath);
  if (!resolved.startsWith(WEB_ROOT + path.sep) && resolved !== WEB_ROOT) {
    return path.join(WEB_ROOT, "index.html");
  }
  if (fs.existsSync(resolved) && fs.statSync(resolved).isFile()) {
    return resolved;
  }
  return path.join(WEB_ROOT, "index.html");
}

function createWindow() {
  const win = new BrowserWindow({
    title: GAME_TITLE,
    width: WINDOW_CONFIG.width,
    height: WINDOW_CONFIG.height,
    minWidth: WINDOW_CONFIG.minWidth,
    minHeight: WINDOW_CONFIG.minHeight,
    backgroundColor: "#0b0e14",
    autoHideMenuBar: true,
    webPreferences: {
      preload: path.join(__dirname, "preload.cjs"),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
      devTools: !app.isPackaged,
    },
  });

  Menu.setApplicationMenu(null);

  win.webContents.setWindowOpenHandler(({ url }) => {
    if (url.startsWith("https://")) {
      void shell.openExternal(url);
    }
    return { action: "deny" };
  });

  const blockForeignNavigation = (event, url) => {
    if (!guards.isAllowedNavigation(url)) {
      event.preventDefault();
    }
  };
  win.webContents.on("will-navigate", blockForeignNavigation);
  win.webContents.on("will-redirect", blockForeignNavigation);

  win.webContents.on("before-input-event", (event, input) => {
    if (guards.isQuitShortcut(input, process.platform)) {
      // Menu.setApplicationMenu(null) removes the default Cmd+Q / Ctrl+Q accelerator.
      event.preventDefault();
      app.quit();
      return;
    }
    const isAltEnter = input.alt && input.key === "Enter" && input.type === "keyDown";
    const isF11 = input.key === "F11" && input.type === "keyDown";
    if (isAltEnter || isF11) {
      event.preventDefault();
      win.setFullScreen(!win.isFullScreen());
    }
  });

  void win.loadURL("app://game/index.html");
  return win;
}

app.whenReady().then(() => {
  const steam = createSteamBridge(STEAM_APP_ID, path.join(app.getPath("userData"), "steam-fallback"));

  session.defaultSession.setPermissionRequestHandler(guards.denyPermissionRequest);
  session.defaultSession.setPermissionCheckHandler(guards.denyPermissionCheck);

  protocol.handle("app", async (request) => {
    const filePath = resolveWebFile(request.url);
    const response = await net.fetch(pathToFileURL(filePath).toString());
    const headers = new Headers(response.headers);
    headers.set("Content-Security-Policy", guards.CONTENT_SECURITY_POLICY);
    return new Response(response.body, {
      status: response.status,
      statusText: response.statusText,
      headers,
    });
  });

  const mainWindow = createWindow();

  guards.registerIpcHandlers(
    ipcMain,
    {
      "steam:status": { fallback: null, run: () => steam.getStatus() },
      "steam:unlockAchievement": { fallback: false, run: (id) => steam.unlockAchievement(id) },
      "steam:cloudRead": { fallback: null, run: (name) => steam.cloudRead(name) },
      "steam:cloudWrite": {
        fallback: false,
        run: (name, content) => steam.cloudWrite(name, content),
      },
      "steam:cloudDelete": { fallback: false, run: (name) => steam.cloudDelete(name) },
      "steam:activateOverlay": { fallback: false, run: (dialog) => steam.activateOverlay(dialog) },
      "desktop:toggleFullscreen": {
        fallback: false,
        run: () => {
          const next = !mainWindow.isFullScreen();
          mainWindow.setFullScreen(next);
          return next;
        },
      },
      "desktop:isFullscreen": { fallback: false, run: () => mainWindow.isFullScreen() },
      "desktop:quit": {
        fallback: undefined,
        run: () => {
          app.quit();
        },
      },
    },
    (message) => console.error("[desktop] " + message),
  );

  app.on("second-instance", () => {
    if (mainWindow.isMinimized()) mainWindow.restore();
    mainWindow.focus();
  });
});

app.on("window-all-closed", () => {
  app.quit();
});
`;
}

/** Pinned desktop toolchain installed into the staged app directory before preview/package. */
export const STEAM_TOOLCHAIN = {
  electron: "45.7.0",
  electronBuilder: "26.18.0",
  steamworks: "^0.3.1",
} as const;

export function buildElectronPackageJson(config: SteamWrapperConfig) {
  return {
    name: `steam-${config.target.slug}`,
    version: config.version,
    private: true,
    description: config.target.subtitle,
    main: "main.cjs",
    author: "W3Dev",
    devDependencies: {
      electron: STEAM_TOOLCHAIN.electron,
      "electron-builder": STEAM_TOOLCHAIN.electronBuilder,
    },
    optionalDependencies: {
      "steamworks.js": STEAM_TOOLCHAIN.steamworks,
    },
    // Bun skips lifecycle scripts by default; electron's postinstall downloads its binary.
    trustedDependencies: ["electron"],
  };
}

export function buildElectronBuilderConfig(config: SteamWrapperConfig) {
  return {
    appId: config.target.appId,
    productName: config.target.title,
    asar: true,
    directories: {
      app: ".",
      output: "../dist",
    },
    files: ["main.cjs", "preload.cjs", "steam-bridge.cjs", "desktop-guards.cjs", "web/**/*"],
    win: {
      target: [{ target: "dir", arch: ["x64"] }],
      executableName: config.target.executableName,
    },
    mac: {
      category: "public.app-category.games",
      target: [{ target: "dir", arch: ["arm64", "x64"] }],
      executableName: config.target.executableName,
    },
    linux: {
      category: "Game",
      target: [{ target: "dir", arch: ["x64"] }],
      executableName: config.target.executableName,
    },
  };
}

export async function writeSteamWrapperFiles(config: SteamWrapperConfig): Promise<{
  readonly appDir: string;
  readonly builderConfigPath: string;
}> {
  const appDir = join(config.target.stageDir, "app");
  await mkdir(appDir, { recursive: true });

  await Promise.all([
    Bun.write(join(appDir, "main.cjs"), buildMainSource(config)),
    Bun.write(join(appDir, "preload.cjs"), buildPreloadSource()),
    Bun.write(join(appDir, "steam-bridge.cjs"), buildSteamBridgeSource()),
    Bun.write(join(appDir, "desktop-guards.cjs"), buildDesktopGuardsSource()),
    Bun.write(
      join(appDir, "package.json"),
      `${JSON.stringify(buildElectronPackageJson(config), null, 2)}\n`,
    ),
    Bun.write(
      join(appDir, "electron-builder.json"),
      `${JSON.stringify(buildElectronBuilderConfig(config), null, 2)}\n`,
    ),
  ]);

  return {
    appDir,
    builderConfigPath: join(appDir, "electron-builder.json"),
  };
}
