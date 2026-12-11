export interface FirebaseWebConfig {
  readonly apiKey: string;
  readonly authDomain: string;
  readonly projectId: string;
  readonly appId: string;
}

export interface OnlineConfig {
  /** Origin of the backend, without a trailing slash; "" when online play is not configured. */
  readonly apiBase: string;
  readonly firebase: FirebaseWebConfig | null;
  /** Development and E2E only: sign in with a fake `e2e.<uid>` id token instead of Firebase. */
  readonly fakeAuth: boolean;
}

type Env = Readonly<Record<string, string | boolean | undefined>>;

const text = (value: unknown): string => (typeof value === "string" ? value.trim() : "");

/** Reads the `VITE_*` values; `.env.example` lists them. Never throws. */
export const readOnlineConfig = (env: Env): OnlineConfig => {
  const apiBase = text(env.VITE_API_BASE_URL).replace(/\/+$/, "");
  const firebase = {
    apiKey: text(env.VITE_FIREBASE_API_KEY),
    authDomain: text(env.VITE_FIREBASE_AUTH_DOMAIN),
    projectId: text(env.VITE_FIREBASE_PROJECT_ID),
    appId: text(env.VITE_FIREBASE_APP_ID),
  };
  const complete = Object.values(firebase).every((value) => value !== "");
  return {
    apiBase,
    firebase: complete ? firebase : null,
    // Never in a production build: the fake id token only exists for the dev server.
    fakeAuth: env.PROD !== true && text(env.VITE_ONLINE_FAKE_AUTH) === "1",
  };
};

/** Online play needs a backend and a way to sign in. */
export const isOnlineConfigured = (config: OnlineConfig): boolean =>
  config.apiBase !== "" && (config.firebase !== null || config.fakeAuth);

/**
 * The only third-party hosts online play contacts: the Firebase SDK's anonymous sign-in. Every
 * other request goes to `apiBase`. The no-data audit allowlists exactly these.
 */
export const FIREBASE_AUTH_ORIGINS: readonly string[] = [
  "https://identitytoolkit.googleapis.com",
  "https://securetoken.googleapis.com",
];
