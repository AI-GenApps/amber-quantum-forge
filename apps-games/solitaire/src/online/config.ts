export interface FirebaseWebConfig {
  readonly apiKey: string;
  readonly authDomain: string;
  readonly projectId: string;
  readonly appId: string;
}

export interface OnlineConfig {
  /** Origin of the backend, without a trailing slash; "" when online features are not configured. */
  readonly apiBase: string;
  readonly firebase: FirebaseWebConfig | null;
  /** Development and E2E only: sign in with a fake `e2e.<uid>` id token instead of Firebase. */
  readonly fakeAuth: boolean;
}

type Env = Readonly<Record<string, string | boolean | undefined>>;

/** The live backend (Vercel project mobile-games-backend); a production build talks to it by default. */
export const PRODUCTION_API_BASE = "https://mobile-games-backend.vercel.app";

const text = (value: unknown): string => (typeof value === "string" ? value.trim() : "");

/**
 * Reads the `VITE_*` values; `.env.example` lists them. Never throws. A production build falls
 * back to the live backend when `VITE_API_BASE_URL` is empty, but online features still need the
 * Firebase web config (or the dev-only fake auth) to switch on.
 */
export const readOnlineConfig = (env: Env): OnlineConfig => {
  const production = env.PROD === true;
  const configured = text(env.VITE_API_BASE_URL).replace(/\/+$/, "");
  const firebase = {
    apiKey: text(env.VITE_FIREBASE_API_KEY),
    authDomain: text(env.VITE_FIREBASE_AUTH_DOMAIN),
    projectId: text(env.VITE_FIREBASE_PROJECT_ID),
    appId: text(env.VITE_FIREBASE_APP_ID),
  };
  const complete = Object.values(firebase).every((value) => value !== "");
  return {
    apiBase: configured !== "" ? configured : production ? PRODUCTION_API_BASE : "",
    firebase: complete ? firebase : null,
    // Never in a production build: the fake id token only exists for the dev server.
    fakeAuth: !production && text(env.VITE_ONLINE_FAKE_AUTH) === "1",
  };
};

/** Online features need a backend and a way to sign in. */
export const isOnlineConfigured = (config: OnlineConfig): boolean =>
  config.apiBase !== "" && (config.firebase !== null || config.fakeAuth);
