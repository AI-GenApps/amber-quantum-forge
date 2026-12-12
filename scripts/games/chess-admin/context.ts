import { readFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { PlayerStore } from "./store";

export const REPO_ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "../../..");
const DEFAULT_BASE_URL = "https://mobile-games-backend.vercel.app";
/** The Ludo Android config holds the (public) Firebase web API key of the shared project. */
const GOOGLE_SERVICES_PATH = join(
  REPO_ROOT,
  "apps-native/games/ludo/android/app/google-services.json",
);

/** The part of the WebSocket the driver uses (Bun's global WebSocket satisfies it; tests fake it). */
export interface SocketPort {
  readonly readyState: number;
  onopen: ((event: unknown) => void) | null;
  onmessage: ((event: { data: unknown }) => void) | null;
  onclose: ((event: { code: number }) => void) | null;
  onerror: ((event: unknown) => void) | null;
  send(data: string): void;
  close(code?: number, reason?: string): void;
}

/** Everything with a side effect lives here so tests can inject fakes. */
export interface Ctx {
  fetch: (input: string | URL | Request, init?: RequestInit) => Promise<Response>;
  now: () => number;
  sleep: (ms: number) => Promise<void>;
  rng: () => number;
  out: (line: string) => void;
  /** Firebase web API key (env FIREBASE_API_KEY / VITE_FIREBASE_API_KEY, else the Ludo google-services.json). Never logged. */
  apiKey: () => string;
  openSocket: (url: string, protocols: string[]) => SocketPort;
  store: PlayerStore;
  baseUrl: string;
  env: NodeJS.ProcessEnv;
}

function readFirebaseApiKey(env: NodeJS.ProcessEnv = process.env): string {
  const fromEnv = env.FIREBASE_API_KEY ?? env.VITE_FIREBASE_API_KEY;
  if (fromEnv) return fromEnv;
  try {
    const parsed = JSON.parse(readFileSync(GOOGLE_SERVICES_PATH, "utf8")) as {
      client?: { api_key?: { current_key?: string }[] }[];
    };
    const key = parsed.client?.[0]?.api_key?.[0]?.current_key;
    if (key) return key;
  } catch {
    // Fall through to the explanatory error.
  }
  throw new Error(
    "No Firebase web API key: set FIREBASE_API_KEY (the same value as VITE_FIREBASE_API_KEY / NEXT_PUBLIC_FIREBASE_API_KEY).",
  );
}

export function createContext(overrides: Partial<Ctx> = {}): Ctx {
  const env = overrides.env ?? process.env;
  return {
    fetch: (input, init) => fetch(input, init),
    now: () => Date.now(),
    sleep: (ms) => new Promise((done) => setTimeout(done, ms)),
    rng: Math.random,
    out: (line) => console.log(line),
    apiKey: () => readFirebaseApiKey(env),
    openSocket: (url, protocols) => new WebSocket(url, protocols) as unknown as SocketPort,
    store: new PlayerStore(),
    baseUrl: (env.CHESS_ADMIN_BASE_URL ?? DEFAULT_BASE_URL).replace(/\/+$/, ""),
    env,
    ...overrides,
  };
}
