import { expect, test } from "bun:test";
import { mkdtemp, rm } from "node:fs/promises";
import { createRequire } from "node:module";
import { tmpdir } from "node:os";
import { join } from "node:path";
import {
  assertSteamworksInstalled,
  OFFLINE_ONLY_NOTICE,
  parseSteamArgs,
  validateWebBundle,
} from "./steam";
import {
  findSteamTarget,
  resolveDepotIds,
  SPACEWAR_APP_ID,
  STEAM_GAME_TARGETS,
} from "./steam-catalog";
import { buildAppVdf, buildDepotVdf, writeSteamPipeFiles } from "./steam-vdf";
import {
  buildElectronBuilderConfig,
  buildElectronPackageJson,
  STEAM_TOOLCHAIN,
  writeSteamWrapperFiles,
} from "./steam-wrapper";

test("registers all fourteen web games with unique slugs and app IDs", () => {
  expect(STEAM_GAME_TARGETS.length).toBe(14);
  expect(new Set(STEAM_GAME_TARGETS.map((item) => item.slug)).size).toBe(14);
  expect(new Set(STEAM_GAME_TARGETS.map((item) => item.appId)).size).toBe(14);

  const cityDrive = findSteamTarget("city-drive");
  expect(cityDrive.tier).toBe("tier1");
  expect(cityDrive.defaultSteamAppId).toBe(SPACEWAR_APP_ID);
  expect(findSteamTarget("the_last_window").slug).toBe("the-last-window");
  expect(() => findSteamTarget("nonexistent")).toThrow("Unknown Steam game slug");
});

test("parses CLI arguments and rejects invalid flags", () => {
  const parsed = parseSteamArgs([
    "stage",
    "city-drive",
    "--app-id",
    "1234560",
    "--platform",
    "win",
    "--platform",
    "linux",
    "--branch",
    "beta",
    "--version",
    "1.2.3",
    "--dry-run",
  ]);
  expect(parsed.command).toBe("stage");
  expect(parsed.slug).toBe("city-drive");
  expect(parsed.appId).toBe(1234560);
  expect(parsed.platforms).toEqual(["win", "linux"]);
  expect(parsed.branch).toBe("beta");
  expect(parsed.version).toBe("1.2.3");
  expect(parsed.previewVdf).toBe(true);

  expect(() => parseSteamArgs(["unknown"])).toThrow("Usage:");
  expect(() => parseSteamArgs(["package", "city-drive"])).toThrow("explicit --app-id");
  expect(() => parseSteamArgs(["vdf", "city-drive"])).toThrow("explicit --app-id");
  expect(() => parseSteamArgs(["package", "city-drive", "--app-id", "480"])).toThrow("Spacewar");
  expect(() => parseSteamArgs(["vdf", "city-drive", "--app-id", "480"])).toThrow("Spacewar");
  expect(parseSteamArgs(["stage", "city-drive"]).appId).toBeNull();
  expect(parseSteamArgs(["preview", "city-drive", "--app-id", "480"]).appId).toBe(480);
  expect(parseSteamArgs(["package", "city-drive", "--app-id", "2500000"]).appId).toBe(2500000);
  expect(() => parseSteamArgs(["stage", "city-drive", "--app-id", "0"])).toThrow(
    "Invalid --app-id",
  );
  expect(() => parseSteamArgs(["stage", "city-drive", "--platform", "ios"])).toThrow(
    "Invalid --platform",
  );
});

test("generates valid SteamPipe app and depot VDF files", () => {
  const depots = resolveDepotIds(2500000);
  expect(depots).toEqual({ win: 2500001, mac: 2500002, linux: 2500003 });

  const depotVdf = buildDepotVdf(2500001, "win");
  expect(depotVdf).toContain('"DepotID" "2500001"');
  expect(depotVdf).toContain('"ContentRoot" "../dist/win"');

  const appVdf = buildAppVdf({
    appId: 2500000,
    description: 'Street Royale "RC1"',
    setLiveBranch: "beta",
    preview: true,
    platforms: ["win", "linux"],
  });
  expect(appVdf).toContain('"appid" "2500000"');
  expect(appVdf).toContain('"desc" "Street Royale \\"RC1\\""');
  expect(appVdf).toContain('"preview" "1"');
  expect(appVdf).toContain('"2500001" "depot_build_2500001.vdf"');
  expect(appVdf).toContain('"2500003" "depot_build_2500003.vdf"');
  expect(appVdf).not.toContain("2500002");
});

test("writes Electron wrapper and runs offline Steamworks fallback cleanly", async () => {
  const workDir = await mkdtemp(join(tmpdir(), "steam-wrapper-test-"));
  try {
    const baseTarget = findSteamTarget("the-last-window");
    const target = { ...baseTarget, stageDir: workDir };

    const wrapper = await writeSteamWrapperFiles({
      target,
      steamAppId: 480,
      version: "0.2.0",
    });
    const vdf = await writeSteamPipeFiles(target, {
      appId: 480,
      description: "Test build",
      setLiveBranch: "",
      preview: true,
      platforms: ["win", "mac", "linux"],
    });

    expect(await Bun.file(join(wrapper.appDir, "main.cjs")).exists()).toBe(true);
    expect(await Bun.file(join(wrapper.appDir, "preload.cjs")).exists()).toBe(true);
    expect(await Bun.file(vdf.appIdFilePath).text()).toBe("480\n");
    expect(vdf.depotVdfPaths.length).toBe(3);

    const pkg = buildElectronPackageJson({ target, steamAppId: 480, version: "0.2.0" });
    expect(pkg.main).toBe("main.cjs");
    const builder = buildElectronBuilderConfig({ target, steamAppId: 480, version: "0.2.0" });
    expect(builder.appId).toBe(target.appId);
    expect(builder.files).not.toContain("steam_appid.txt");
    expect(builder).not.toHaveProperty("extraResources");
    expect(await Bun.file(join(wrapper.appDir, "main.cjs")).text()).not.toContain("process.env");
    expect(builder.win.executableName).toBe("the-last-window");

    const requireFromTemp = createRequire(join(wrapper.appDir, "package.json"));
    const bridgeMod = requireFromTemp("./steam-bridge.cjs") as {
      createSteamBridge: (
        appId: number,
        dir: string,
      ) => {
        getStatus: () => { mode: string; steamAvailable: boolean; appId: number };
        unlockAchievement: (id: string) => boolean;
        cloudWrite: (name: string, content: string) => boolean;
        cloudRead: (name: string) => string | null;
        cloudDelete: (name: string) => boolean;
      };
    };

    const bridge = bridgeMod.createSteamBridge(480, join(workDir, "fallback"));
    expect(bridge.getStatus().mode).toBe("offline-fallback");
    expect(bridge.getStatus().steamAvailable).toBe(false);
    expect(bridge.unlockAchievement("first_cup")).toBe(true);
    expect(bridge.cloudWrite("save.json", '{"day":3}')).toBe(true);
    expect(bridge.cloudRead("save.json")).toBe('{"day":3}');
    expect(bridge.cloudDelete("save.json")).toBe(true);
    expect(bridge.cloudRead("save.json")).toBeNull();
  } finally {
    await rm(workDir, { recursive: true, force: true });
  }
});

test("validates staged Vite web bundles and rejects private or malformed files", async () => {
  const webDir = await mkdtemp(join(tmpdir(), "steam-bundle-test-"));
  try {
    const scriptTag = '<script type="module" src="/assets/app.js"></script>';
    await Bun.write(join(webDir, "index.html"), scriptTag);
    await expect(validateWebBundle(webDir)).rejects.toThrow("does not exist");

    await Bun.write(join(webDir, "assets/app.js"), "export {}");
    const ok = await validateWebBundle(webDir);
    expect(ok.fileCount).toBe(2);
    expect(ok.entryScript).toBe("/assets/app.js");

    await Bun.write(join(webDir, ".env.local"), "SECRET=1");
    await expect(validateWebBundle(webDir)).rejects.toThrow("unexpected file");
  } finally {
    await rm(webDir, { recursive: true, force: true });
  }
});

test("generated wrapper package.json pins the Electron toolchain so install can run", () => {
  const target = findSteamTarget("city-drive");
  const pkg = buildElectronPackageJson({ target, steamAppId: 2500000, version: "1.0.0" });
  expect(pkg.devDependencies.electron).toBe(STEAM_TOOLCHAIN.electron);
  expect(pkg.devDependencies["electron-builder"]).toBe(STEAM_TOOLCHAIN.electronBuilder);
  expect(pkg.devDependencies.electron).toMatch(/^\d+\.\d+\.\d+$/);
  expect(pkg.devDependencies["electron-builder"]).toMatch(/^\d+\.\d+\.\d+$/);
  expect(pkg.optionalDependencies["steamworks.js"]).toBeTruthy();
  expect(pkg.trustedDependencies).toContain("electron");
});

test("packaging fails without steamworks.js unless the App ID is Spacewar", async () => {
  const appDir = await mkdtemp(join(tmpdir(), "steam-deps-test-"));
  try {
    await expect(assertSteamworksInstalled(appDir, 2500000)).rejects.toThrow("steamworks.js");
    await assertSteamworksInstalled(appDir, SPACEWAR_APP_ID);
    await Bun.write(join(appDir, "node_modules/steamworks.js/package.json"), "{}");
    await assertSteamworksInstalled(appDir, 2500000);
  } finally {
    await rm(appDir, { recursive: true, force: true });
  }
});

test("desktop guards restore the quit shortcut that a null application menu removes", async () => {
  const workDir = await mkdtemp(join(tmpdir(), "steam-guards-test-"));
  try {
    const target = { ...findSteamTarget("lantern-loops"), stageDir: workDir };
    const wrapper = await writeSteamWrapperFiles({ target, steamAppId: 480, version: "0.1.0" });
    const guards = createRequire(join(wrapper.appDir, "package.json"))("./desktop-guards.cjs") as {
      isQuitShortcut: (input: object, platform: string) => boolean;
    };
    const press = (key: string, extra: object) => ({ type: "keyDown", key, ...extra });
    expect(guards.isQuitShortcut(press("q", { meta: true }), "darwin")).toBe(true);
    expect(guards.isQuitShortcut(press("Q", { meta: true }), "darwin")).toBe(true);
    expect(guards.isQuitShortcut(press("q", { control: true }), "darwin")).toBe(false);
    expect(guards.isQuitShortcut(press("q", { control: true }), "win32")).toBe(true);
    expect(guards.isQuitShortcut(press("q", { control: true }), "linux")).toBe(true);
    expect(guards.isQuitShortcut(press("q", {}), "linux")).toBe(false);
    expect(guards.isQuitShortcut({ type: "keyUp", key: "q", meta: true }, "darwin")).toBe(false);
    expect(await Bun.file(join(wrapper.appDir, "main.cjs")).text()).toContain("isQuitShortcut");
    expect(
      buildElectronBuilderConfig({ target, steamAppId: 480, version: "0.1.0" }).files,
    ).toContain("desktop-guards.cjs");
  } finally {
    await rm(workDir, { recursive: true, force: true });
  }
});

test("stage warns that v1 Steam builds are offline-only", () => {
  expect(OFFLINE_ONLY_NOTICE).toContain("offline-only");
  expect(OFFLINE_ONLY_NOTICE).toContain("leaderboards");
  expect(OFFLINE_ONLY_NOTICE).toContain("cloud saves");
});

test("desktop guards confine navigation and IPC to the app:// origin and contain handler errors", async () => {
  const workDir = await mkdtemp(join(tmpdir(), "steam-guards-ipc-test-"));
  try {
    const target = { ...findSteamTarget("lantern-loops"), stageDir: workDir };
    const wrapper = await writeSteamWrapperFiles({ target, steamAppId: 480, version: "0.1.0" });
    const main = await Bun.file(join(wrapper.appDir, "main.cjs")).text();
    expect(main).toContain('"will-navigate"');
    expect(main).toContain('"will-redirect"');
    type Handler = (event: object, ...args: unknown[]) => Promise<unknown>;
    const guards = createRequire(join(wrapper.appDir, "package.json"))("./desktop-guards.cjs") as {
      isAllowedNavigation: (url: string) => boolean;
      registerIpcHandlers: (
        ipcMain: { handle: (channel: string, handler: Handler) => void },
        table: Record<string, { fallback: unknown; run: (...args: unknown[]) => unknown }>,
        log: (message: string) => void,
      ) => void;
    };
    expect(guards.isAllowedNavigation("app://game/index.html")).toBe(true);
    expect(guards.isAllowedNavigation("https://example.com/")).toBe(false);
    expect(guards.isAllowedNavigation("app://evil/index.html")).toBe(false);
    expect(guards.isAllowedNavigation("file:///etc/passwd")).toBe(false);

    const handlers = new Map<string, Handler>();
    const logs: string[] = [];
    guards.registerIpcHandlers(
      { handle: (channel, handler) => handlers.set(channel, handler) },
      {
        ok: { fallback: false, run: (value) => value },
        boom: {
          fallback: "safe",
          run: () => {
            throw new Error("nope");
          },
        },
      },
      (message) => logs.push(message),
    );
    const trusted = { senderFrame: { url: "app://game/index.html" } };
    expect(await handlers.get("ok")?.(trusted, 42)).toBe(42);
    expect(await handlers.get("boom")?.(trusted)).toBe("safe");
    expect(await handlers.get("ok")?.({ senderFrame: { url: "https://evil.test/" } }, 42)).toBe(
      false,
    );
    expect(await handlers.get("ok")?.({ senderFrame: null }, 42)).toBe(false);
    expect(await handlers.get("ok")?.({}, 42)).toBe(false);
    expect(logs.length).toBe(4);
  } finally {
    await rm(workDir, { recursive: true, force: true });
  }
});

test("desktop guards ship a locked-down CSP that still allows WebAssembly, and deny permissions", async () => {
  const workDir = await mkdtemp(join(tmpdir(), "steam-guards-csp-test-"));
  try {
    const target = { ...findSteamTarget("city-drive"), stageDir: workDir };
    const wrapper = await writeSteamWrapperFiles({ target, steamAppId: 480, version: "0.1.0" });
    const main = await Bun.file(join(wrapper.appDir, "main.cjs")).text();
    expect(main).toContain("Content-Security-Policy");
    expect(main).toContain("setPermissionRequestHandler");
    expect(main).toContain("setPermissionCheckHandler");
    const guards = createRequire(join(wrapper.appDir, "package.json"))("./desktop-guards.cjs") as {
      CONTENT_SECURITY_POLICY: string;
      denyPermissionRequest: (wc: unknown, permission: string, cb: (ok: boolean) => void) => void;
      denyPermissionCheck: () => boolean;
    };
    const csp = guards.CONTENT_SECURITY_POLICY;
    expect(csp).toContain("script-src 'self' 'wasm-unsafe-eval'");
    expect(csp).not.toContain("'unsafe-eval'");
    expect(csp).not.toMatch(/https?:/);
    expect(csp).toContain("object-src 'none'");
    const decisions: boolean[] = [];
    guards.denyPermissionRequest(null, "media", (ok) => decisions.push(ok));
    expect(decisions).toEqual([false]);
    expect(guards.denyPermissionCheck()).toBe(false);
  } finally {
    await rm(workDir, { recursive: true, force: true });
  }
});

test("resolveWebFile serves assets, falls back to index.html only for extensionless routes, and 404s the rest", async () => {
  const workDir = await mkdtemp(join(tmpdir(), "steam-resolve-test-"));
  try {
    const target = { ...findSteamTarget("chess"), stageDir: workDir };
    const wrapper = await writeSteamWrapperFiles({ target, steamAppId: 480, version: "0.1.0" });
    const webRoot = join(workDir, "app", "web");
    await Bun.write(join(webRoot, "index.html"), "<html></html>");
    await Bun.write(join(webRoot, "assets/app.js"), "export {}");
    await Bun.write(join(workDir, "secret.txt"), "nope");
    const { resolveWebFile } = createRequire(join(wrapper.appDir, "package.json"))(
      "./desktop-guards.cjs",
    ) as { resolveWebFile: (root: string, url: string) => string | null };

    expect(resolveWebFile(webRoot, "app://game/")).toBe(join(webRoot, "index.html"));
    expect(resolveWebFile(webRoot, "app://game/index.html")).toBe(join(webRoot, "index.html"));
    expect(resolveWebFile(webRoot, "app://game/assets/app.js")).toBe(
      join(webRoot, "assets/app.js"),
    );
    expect(resolveWebFile(webRoot, "app://game/play/level-3")).toBe(join(webRoot, "index.html"));
    expect(resolveWebFile(webRoot, "app://game/assets/missing.js")).toBeNull();
    expect(resolveWebFile(webRoot, "app://game/missing.png")).toBeNull();
    expect(resolveWebFile(webRoot, "app://game/../../secret.txt")).toBeNull();
    expect(resolveWebFile(webRoot, "app://game/%2e%2e/%2e%2e/secret.txt")).toBeNull();
    expect(resolveWebFile(webRoot, "app://game/%E0%A4%A")).toBeNull();
  } finally {
    await rm(workDir, { recursive: true, force: true });
  }
});
