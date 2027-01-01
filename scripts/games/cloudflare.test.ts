import { expect, test } from "bun:test";
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { checkSite, games, workerConfig } from "./cloudflare";

test("fifteen distinct Workers with only static assets and workers.dev enabled", () => {
  expect(new Set(games.map((game) => game.name)).size).toBe(16);
  for (const game of games) {
    const config = workerConfig(game.name);
    expect(config.name).toMatch(/^w3games-[a-z-]+$/);
    expect(config.assets.directory).toBe("./site");
    expect(config.workers_dev).toBe(true);
    expect(config).not.toHaveProperty("main");
    expect(config).not.toHaveProperty("routes");
  }
});

test("validate static Vite entry and reject incomplete, private and YouTube output", async () => {
  const site = await mkdtemp(join(tmpdir(), "game-check-"));
  try {
    const script = '<script type="module" src="/assets/game.js"></script>';
    const index = join(site, "index.html");
    await Bun.write(index, script);
    await expect(checkSite(site)).rejects.toThrow("entry point");
    await Bun.write(join(site, "assets/game.js"), "export {}");
    expect((await checkSite(site)).count).toBe(2);
    await Bun.write(index, '<script src="https://www.youtube.com/game_api/v1"></script>' + script);
    await expect(checkSite(site)).rejects.toThrow("entry point");
    await Bun.write(index, script);
    await Bun.write(join(site, ".env.local"), "test");
    await expect(checkSite(site)).rejects.toThrow("unexpected file");
  } finally {
    await rm(site, { recursive: true, force: true });
  }
});

test("only the multiplayer workflow publishes the two-player origin", async () => {
  const { env } = await Bun.file("apps/duo-worker/wrangler.jsonc").json();
  expect(env.production.name).toBe("w3games-two-player");
  expect(games.map((game) => game.name)).not.toContain(env.production.name);
  expect(env.staging.name).toBe("duo-pilot-staging");
});
