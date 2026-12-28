import { mkdir, readdir, stat } from "node:fs/promises";
import { join, resolve } from "node:path";
import { GAME_REGISTRY } from "./registry-games";

const root = resolve(import.meta.dir, "../..");
const slugs = [
  "city-drive",
  "lantern-loops",
  "floodplain-dispatch",
  "cloud-observatory",
  "the-last-window",
  "dress-rehearsal",
  "lost-parcel-desk",
  "chess",
  "solitaire",
  "tide-tiles",
  "hex-hive",
  "drop-fuse",
  "merge-trails",
  "element-forge",
  "crowd-cannon",
  "two-player",
] as const;

export const games = slugs.map((slug) => {
  const app = `apps-games/${slug}`;
  if (!GAME_REGISTRY.some((game) => game.engine === "web" && game.paths.app === app)) {
    throw new Error(`Missing registered web game: ${slug}`);
  }
  const dir = join(root, "node_modules/.cache/cloudflare-games", slug);
  return { slug, app: join(root, app), dir, name: `w3games-${slug}`, site: join(dir, "site") };
});

type Game = (typeof games)[number];

export function workerConfig(name: string) {
  return {
    name,
    compatibility_date: "2026-08-01",
    workers_dev: true,
    preview_urls: false,
    assets: { directory: "./site" },
  };
}

export async function checkSite(site: string) {
  const entries = await readdir(site, { recursive: true, withFileTypes: true });
  let count = 0;
  for (const entry of entries) {
    if (entry.isDirectory()) continue;
    const file = join(entry.parentPath, entry.name);
    if (
      !entry.isFile() ||
      /^(?:\.env|\.dev\.vars|_worker\.js)|\.(?:pem|key|map)$/i.test(entry.name)
    ) {
      throw new Error(`Refusing unexpected file: ${file}`);
    }
    if ((await stat(file)).size > 25 * 1024 * 1024) throw new Error(`Asset too large: ${file}`);
    count++;
  }
  if (count > 20000) throw new Error("Static asset file limit exceeded");
  const html = await Bun.file(join(site, "index.html")).text();
  const module = html.match(/<script[^>]+src="(\/assets\/[\w.-]+\.js)"/)?.[1];
  if (
    !module ||
    !(await Bun.file(join(site, module)).exists()) ||
    html.includes("youtube.com/game_api")
  ) {
    throw new Error(`Missing standard Vite entry point in ${site}`);
  }
  return { module, count };
}

async function run(cmd: string[], cwd: string) {
  const process = Bun.spawn(cmd, { cwd, stdout: "inherit", stderr: "inherit" });
  if ((await process.exited) !== 0) throw new Error(`Failed: ${cmd.join(" ")}`);
}

async function build(game: Game) {
  await mkdir(game.dir, { recursive: true });
  await run(["bun", "run", "build", "--outDir", game.site, "--emptyOutDir"], game.app);
  const { count } = await checkSite(game.site);
  console.log(`${game.name}: ${count} static files`);
}

async function verify(url: string, site: string) {
  const { module } = await checkSite(site);
  for (let attempt = 0; attempt < 24; attempt++) {
    try {
      const page = await fetch(url, { signal: AbortSignal.timeout(10000) });
      if (page.ok && (await page.text()).includes(module)) {
        const script = await fetch(new URL(module, url), { signal: AbortSignal.timeout(10000) });
        if (script.ok && script.headers.get("content-type")?.includes("javascript")) {
          await script.body?.cancel();
          console.log(`Verified ${url}`);
          return;
        }
      }
    } catch (error) {
      console.warn(String(error));
    }
    await Bun.sleep(5000);
  }
  throw new Error(`Failed to verify ${url}`);
}

async function getSubdomain() {
  const account = process.env.CLOUDFLARE_ACCOUNT_ID;
  const token = process.env.CLOUDFLARE_API_TOKEN;
  if (!account || !/^[a-f0-9]{32}$/.test(account) || !token)
    throw new Error("Missing Cloudflare deployment credentials");
  const response = await fetch(
    `https://api.cloudflare.com/client/v4/accounts/${account}/workers/subdomain`,
    {
      headers: { Authorization: `Bearer ${token}` },
    },
  );
  if (!response.ok) throw new Error(`Cannot read Workers subdomain (HTTP ${response.status})`);
  const body: unknown = await response.json();
  if (
    body &&
    typeof body === "object" &&
    "result" in body &&
    body.result &&
    typeof body.result === "object" &&
    "subdomain" in body.result &&
    typeof body.result.subdomain === "string" &&
    /^[a-z0-9-]+$/.test(body.result.subdomain)
  )
    return body.result.subdomain;
  throw new Error("Set up the workers.dev subdomain before deployment");
}

async function publish(game: Game, dryRun: boolean) {
  await checkSite(game.site);
  const config = join(game.dir, "wrangler.json");
  await Bun.write(config, JSON.stringify(workerConfig(game.name)));
  await run(["wrangler", "deploy", "--config", config, ...(dryRun ? ["--dry-run"] : [])], game.dir);
}

if (import.meta.main) {
  const [command, slug] = Bun.argv.slice(2);
  const targets = games.filter((game) => !slug || game.slug === slug);
  if (!targets.length || !["build", "dry-run", "deploy"].includes(command ?? "")) {
    throw new Error("Use build, dry-run or deploy followed by an optional game folder name");
  }
  const subdomain = command === "deploy" ? await getSubdomain() : null;
  for (const game of targets) {
    if (command === "build") await build(game);
    else await publish(game, subdomain === null);
  }
  if (subdomain) {
    const checks = await Promise.allSettled(
      targets.map((game) => verify(`https://${game.name}.${subdomain}.workers.dev/`, game.site)),
    );
    const failures = checks.flatMap((check) => (check.status === "rejected" ? [check.reason] : []));
    if (failures.length) throw new AggregateError(failures, "Game verification failed");
  }
}
