import { type ChildProcess, execFileSync, spawn } from "node:child_process";
import { existsSync, mkdtempSync, rmSync } from "node:fs";
import { connect, createServer } from "node:net";
import { tmpdir } from "node:os";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

/// Throwaway local infrastructure for the realtime integration test: a Redis
/// server, a PostgreSQL cluster with the chess migration, and server processes.
/// Everything binds 127.0.0.1 on random ports and is removed afterwards.

const here = dirname(fileURLToPath(import.meta.url));
export const API_DIR = resolve(here, "../..");
export const REPO_ROOT = resolve(API_DIR, "../..");

const BIN_DIRS = [
  "/opt/homebrew/bin",
  "/opt/homebrew/opt/postgresql@16/bin",
  "/opt/homebrew/opt/postgresql@17/bin",
  "/usr/local/bin",
  "/usr/lib/postgresql/16/bin",
  "/usr/lib/postgresql/17/bin",
];

export function findBinary(name: string): string {
  const dirs = [...(process.env.PATH ?? "").split(":"), ...BIN_DIRS];
  for (const dir of dirs) {
    const candidate = join(dir, name);
    if (dir && existsSync(candidate)) return candidate;
  }
  throw new Error(
    `${name} not found. Install it first (macOS: brew install redis postgresql@16) and rerun.`,
  );
}

/** Directory holding a full PostgreSQL server install (`postgres` next to `initdb`; libpq alone has no server). */
function postgresBinDir(): string {
  const dirs = [...(process.env.PATH ?? "").split(":"), ...BIN_DIRS];
  for (const dir of dirs) {
    if (dir && existsSync(join(dir, "postgres")) && existsSync(join(dir, "initdb"))) return dir;
  }
  throw new Error(
    "PostgreSQL server binaries not found (postgres + initdb). macOS: brew install postgresql@16 and rerun.",
  );
}

export async function freePort(): Promise<number> {
  return new Promise((resolvePort, reject) => {
    const probe = createServer();
    probe.once("error", reject);
    probe.listen(0, "127.0.0.1", () => {
      const address = probe.address();
      const port = typeof address === "object" && address ? address.port : 0;
      probe.close(() => resolvePort(port));
    });
  });
}

async function waitForPort(port: number, what: string, timeoutMs = 20_000): Promise<void> {
  const start = Date.now();
  for (;;) {
    const open = await new Promise<boolean>((done) => {
      const socket = connect(port, "127.0.0.1");
      socket.once("connect", () => {
        socket.destroy();
        done(true);
      });
      socket.once("error", () => done(false));
    });
    if (open) return;
    if (Date.now() - start > timeoutMs) throw new Error(`${what} did not open port ${port}`);
    await new Promise((r) => setTimeout(r, 50));
  }
}

export interface Service {
  url: string;
  stop(): Promise<void>;
}

export async function startRedis(): Promise<Service & { version: string }> {
  const bin = findBinary("redis-server");
  const port = await freePort();
  const dir = mkdtempSync(join(tmpdir(), "chess-redis-"));
  const child = spawn(
    bin,
    [
      "--port",
      String(port),
      "--bind",
      "127.0.0.1",
      "--save",
      "",
      "--appendonly",
      "no",
      "--dir",
      dir,
    ],
    { stdio: "ignore" },
  );
  await waitForPort(port, "redis-server");
  const version = execFileSync(bin, ["--version"], { encoding: "utf8" }).trim();
  return {
    url: `redis://127.0.0.1:${port}`,
    version,
    async stop() {
      child.kill("SIGTERM");
      await new Promise((r) => child.once("exit", r));
      rmSync(dir, { recursive: true, force: true });
    },
  };
}

export async function startPostgres(): Promise<Service & { version: string }> {
  const binDir = postgresBinDir();
  const initdb = join(binDir, "initdb");
  const pgCtl = join(binDir, "pg_ctl");
  const createdb = join(binDir, "createdb");
  const psql = join(binDir, "psql");
  const port = await freePort();
  const dir = mkdtempSync(join(tmpdir(), "chess-pg-"));
  const data = join(dir, "data");
  // The postmaster refuses to start on macOS without a valid locale in the environment.
  const env = { ...process.env, LC_ALL: process.env.LC_ALL ?? "en_US.UTF-8" };
  execFileSync(initdb, ["-D", data, "-U", "chess", "--auth=trust", "-E", "UTF8", "--no-sync"], {
    stdio: "ignore",
    env,
  });
  execFileSync(
    pgCtl,
    [
      "-D",
      data,
      "-o",
      `-p ${port} -c listen_addresses=127.0.0.1 -c unix_socket_directories=${dir} -c fsync=off`,
      "-l",
      join(dir, "postgres.log"),
      "-w",
      "start",
    ],
    { stdio: "ignore", env },
  );
  const conn = ["-h", "127.0.0.1", "-p", String(port), "-U", "chess"];
  execFileSync(createdb, [...conn, "chess_realtime"], { stdio: "ignore" });
  const migration = join(REPO_ROOT, "packages/db/migrations/0013_sturdy_eternity.sql");
  execFileSync(
    psql,
    [...conn, "-d", "chess_realtime", "-v", "ON_ERROR_STOP=1", "-q", "-f", migration],
    {
      stdio: "ignore",
    },
  );
  const version = execFileSync(
    psql,
    [...conn, "-d", "chess_realtime", "-Atc", "show server_version"],
    {
      encoding: "utf8",
    },
  ).trim();
  return {
    url: `postgres://chess@127.0.0.1:${port}/chess_realtime`,
    version: `PostgreSQL ${version}`,
    async stop() {
      try {
        execFileSync(pgCtl, ["-D", data, "-m", "immediate", "-w", "stop"], { stdio: "ignore" });
      } finally {
        rmSync(dir, { recursive: true, force: true });
      }
    },
  };
}

export interface ServerProcess {
  port: number;
  pid: number;
  instanceId: string;
  fanout: string;
  base: string;
  logs: string[];
  stop(): Promise<void>;
}

export async function startServer(
  instanceId: string,
  env: { databaseUrl: string; redisUrl?: string; apiJwtSecret: string; lazyPublisher?: boolean },
): Promise<ServerProcess> {
  const bun = process.env.BUN_BIN ?? findBinary("bun");
  const childEnv: Record<string, string> = {
    PATH: process.env.PATH ?? "",
    HOME: process.env.HOME ?? "",
    DATABASE_URL: env.databaseUrl,
    DATABASE_POOL_MAX: "4",
    API_JWT_SECRET: env.apiJwtSecret,
    CHESS_INSTANCE_ID: instanceId,
    NODE_ENV: "test",
  };
  if (env.redisUrl) childEnv.REDIS_URL = env.redisUrl;
  if (env.lazyPublisher) childEnv.CHESS_LAZY_PUBLISHER = "1";
  const child: ChildProcess = spawn(bun, ["run", "test/chess-realtime/server.ts"], {
    cwd: API_DIR,
    env: childEnv,
    stdio: ["ignore", "pipe", "pipe"],
  });
  const logs: string[] = [];
  const ready = await new Promise<{ port: number; fanout: string; pid: number }>((done, fail) => {
    const timer = setTimeout(
      () => fail(new Error(`server ${instanceId} did not start:\n${logs.join("")}`)),
      30_000,
    );
    const onData = (chunk: Buffer) => {
      const text = chunk.toString();
      logs.push(text);
      const match = /READY (\{.*\})/.exec(text);
      if (match?.[1]) {
        clearTimeout(timer);
        done(JSON.parse(match[1]));
      }
    };
    child.stdout?.on("data", onData);
    child.stderr?.on("data", (chunk: Buffer) => logs.push(chunk.toString()));
    child.once("exit", (code) => {
      clearTimeout(timer);
      fail(new Error(`server ${instanceId} exited with ${code}:\n${logs.join("")}`));
    });
  });
  return {
    ...ready,
    instanceId,
    base: `http://127.0.0.1:${ready.port}`,
    logs,
    async stop() {
      child.removeAllListeners("exit");
      child.kill("SIGTERM");
      await new Promise((r) => {
        const kill = setTimeout(() => child.kill("SIGKILL"), 5_000);
        child.once("exit", () => {
          clearTimeout(kill);
          r(undefined);
        });
      });
    },
  };
}
