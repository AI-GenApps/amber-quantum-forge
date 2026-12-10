import { spawn } from "node:child_process";
import { readFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { PlayerStore } from "./store";

export const REPO_ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "../../..");
export const DEFAULT_BASE_URL = "https://mobile-games-backend.vercel.app";
const GOOGLE_SERVICES_PATH = join(
  REPO_ROOT,
  "apps-native/games/ludo/android/app/google-services.json",
);

export type LudoEnv = "debug" | "staging";

export interface ExecResult {
  code: number;
  stdout: string;
  stderr: string;
}

export interface ExecOptions {
  env?: Record<string, string | undefined>;
  cwd?: string;
  /** Stream the child's output to our stdout/stderr (long builds). */
  inherit?: boolean;
}

/** Everything with a side effect lives here so tests can inject mocks. */
export interface Ctx {
  fetch: (input: string | URL | Request, init?: RequestInit) => Promise<Response>;
  now: () => number;
  sleep: (ms: number) => Promise<void>;
  rng: () => number;
  out: (line: string) => void;
  /** Reads the Firebase web API key. Never logged. */
  apiKey: () => string;
  store: PlayerStore;
  baseUrl: string;
  env: LudoEnv;
  exec: (command: string, args: string[], options?: ExecOptions) => Promise<ExecResult>;
}

export function readFirebaseApiKey(): string {
  let parsed: unknown;
  try {
    parsed = JSON.parse(readFileSync(GOOGLE_SERVICES_PATH, "utf8"));
  } catch {
    throw new Error(
      "Cannot read the Firebase API key: apps-native/games/ludo/android/app/google-services.json is missing.",
    );
  }
  const clients = (parsed as { client?: { api_key?: { current_key?: string }[] }[] }).client;
  const key = clients?.[0]?.api_key?.[0]?.current_key;
  if (!key) throw new Error("google-services.json has no client[0].api_key[0].current_key");
  return key;
}

export function realExec(
  command: string,
  args: string[],
  options: ExecOptions = {},
): Promise<ExecResult> {
  return new Promise((resolvePromise, reject) => {
    const child = spawn(command, args, {
      cwd: options.cwd,
      env: { ...process.env, ...options.env } as NodeJS.ProcessEnv,
      stdio: options.inherit ? "inherit" : ["ignore", "pipe", "pipe"],
    });
    let stdout = "";
    let stderr = "";
    child.stdout?.on("data", (chunk) => {
      stdout += chunk;
    });
    child.stderr?.on("data", (chunk) => {
      stderr += chunk;
    });
    child.on("error", reject);
    child.on("close", (code) => resolvePromise({ code: code ?? 1, stdout, stderr }));
  });
}

export function createContext(overrides: Partial<Ctx> = {}): Ctx {
  return {
    fetch: (input, init) => fetch(input, init),
    now: () => Date.now(),
    sleep: (ms) => new Promise((done) => setTimeout(done, ms)),
    rng: Math.random,
    out: (line) => console.log(line),
    apiKey: readFirebaseApiKey,
    store: new PlayerStore(),
    baseUrl: DEFAULT_BASE_URL,
    env: "debug",
    exec: realExec,
    ...overrides,
  };
}
