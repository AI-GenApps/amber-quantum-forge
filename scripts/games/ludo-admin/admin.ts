import { createRequire } from "node:module";
import { join } from "node:path";
import { LudoApi, type WireMatchState } from "./api";
import { flagInt, type ParsedArgs, requireFlag, requirePositional, UsageError } from "./args";
import { PlayerAuth, signUpPlayer } from "./auth";
import { type Ctx, REPO_ROOT } from "./context";
import { LudoApiError } from "./http";

export const ADMIN_PLAYER_NAME = "cli-admin";
const DEFAULT_FIREBASE_PROJECT_ID = "w3dev-games";

export interface AdminCredentials {
  projectId: string;
  clientEmail: string;
  privateKey: string;
}

/** Reads FIREBASE_* env vars; a literal `\n` in the private key is normalized to a newline. */
export function readAdminCredentials(env: NodeJS.ProcessEnv = process.env): AdminCredentials {
  const clientEmail = env.FIREBASE_CLIENT_EMAIL;
  const rawKey = env.FIREBASE_PRIVATE_KEY;
  if (!clientEmail || !rawKey) {
    throw new UsageError(
      "admin bootstrap needs FIREBASE_CLIENT_EMAIL and FIREBASE_PRIVATE_KEY in the environment",
    );
  }
  return {
    projectId: env.FIREBASE_PROJECT_ID ?? DEFAULT_FIREBASE_PROJECT_ID,
    clientEmail,
    privateKey: rawKey.replace(/\\n/g, "\n"),
  };
}

/**
 * The narrowly scoped Firebase custom claim that authorizes ONLY the Ludo debug
 * admin endpoints (must match `LUDO_DEBUG_ADMIN_CLAIM` in
 * packages/api/src/games/ludo/admin-auth.ts). Never set the platform-wide
 * `admin` claim from debug tooling: that grants production config writes and
 * web /admin.
 */
export const LUDO_DEBUG_ADMIN_CLAIM = "ludo_debug_admin";

/** The exact custom claims bootstrap writes (replaces any existing claims on the CLI user). */
export const LUDO_DEBUG_ADMIN_CLAIMS: Readonly<Record<string, true>> = Object.freeze({
  [LUDO_DEBUG_ADMIN_CLAIM]: true,
});

/** Sets the `ludo_debug_admin: true` custom claim. */
export type ClaimSetter = (credentials: AdminCredentials, uid: string) => Promise<void>;

/** The slice of firebase-admin used here (the package is not resolvable from scripts/ for types). */
export interface FirebaseAdminModule {
  apps: ({ name: string } | null)[];
  initializeApp(options: Record<string, unknown>, name: string): { name: string };
  credential: { cert(credentials: AdminCredentials): unknown };
  auth(app: { name: string }): {
    setCustomUserClaims(uid: string, claims: Record<string, unknown>): Promise<void>;
  };
}

/** Writes exactly `LUDO_DEBUG_ADMIN_CLAIMS` (never `admin`) on `uid`. */
export async function applyLudoDebugAdminClaim(
  firebaseAdmin: FirebaseAdminModule,
  credentials: AdminCredentials,
  uid: string,
): Promise<void> {
  const app =
    firebaseAdmin.apps.find((candidate) => candidate?.name === "ludo-admin-cli") ??
    firebaseAdmin.initializeApp(
      { credential: firebaseAdmin.credential.cert(credentials), projectId: credentials.projectId },
      "ludo-admin-cli",
    );
  await firebaseAdmin.auth(app).setCustomUserClaims(uid, { ...LUDO_DEBUG_ADMIN_CLAIMS });
}

/** firebase-admin is a dependency of packages/api (not hoisted), so resolve it from there. */
export const setLudoDebugAdminClaim: ClaimSetter = async (credentials, uid) => {
  const requireFromApi = createRequire(join(REPO_ROOT, "packages/api/package.json"));
  const firebaseAdmin = requireFromApi("firebase-admin") as FirebaseAdminModule;
  await applyLudoDebugAdminClaim(firebaseAdmin, credentials, uid);
};

export async function adminBootstrap(
  ctx: Ctx,
  claimSetter: ClaimSetter = setLudoDebugAdminClaim,
): Promise<void> {
  const credentials = readAdminCredentials();
  const player = ctx.store.get(ADMIN_PLAYER_NAME) ?? (await signUpPlayer(ctx, ADMIN_PLAYER_NAME));
  await claimSetter(credentials, player.subject);
  const auth = new PlayerAuth(ctx, ADMIN_PLAYER_NAME);
  // Claims only appear in a freshly minted ID token, so force a refresh before exchanging.
  await auth.refreshIdToken();
  await auth.apiAccessToken();
  ctx.store.update(ADMIN_PLAYER_NAME, (stored) => {
    stored.isAdmin = true;
  });
  ctx.out(
    `admin player '${ADMIN_PLAYER_NAME}' ready subject=${player.subject} (custom claim ${LUDO_DEBUG_ADMIN_CLAIM}:true set)`,
  );
}

function adminApi(ctx: Ctx): LudoApi {
  const player = ctx.store.get(ADMIN_PLAYER_NAME);
  if (!player?.isAdmin) throw new UsageError("No admin player yet. Run: admin bootstrap");
  return new LudoApi(ctx, new PlayerAuth(ctx, ADMIN_PLAYER_NAME));
}

/** `GET /admin/matches/:id` as cli-admin: the match's public state without needing a seat. */
export async function adminReadMatch(ctx: Ctx, matchId: string): Promise<WireMatchState> {
  const result = (await adminApi(ctx).adminGet(`/matches/${matchId}`)) as {
    match_state: WireMatchState;
  };
  return result.match_state;
}

export function parseDiceValues(value: string): number[] {
  const values = value.split(",").map((part) => part.trim());
  if (values.some((part) => !/^[1-6]$/.test(part))) {
    throw new UsageError(`dice values must be a comma-separated list of 1-6, got '${value}'`);
  }
  return values.map(Number);
}

/** `--subject` may be a raw Firebase uid or the name of a stored player. */
function resolveSubject(ctx: Ctx, subject: string): string {
  return ctx.store.get(subject)?.subject ?? subject;
}

export async function adminCommand(ctx: Ctx, parsed: ParsedArgs): Promise<void> {
  const action = requirePositional(parsed, 1, "bootstrap|dice|grant|expire-turn|surrender");
  if (action === "bootstrap") return adminBootstrap(ctx);
  const api = adminApi(ctx);
  if (action === "dice") {
    const matchId = requirePositional(parsed, 2, "matchId");
    const values = parseDiceValues(requirePositional(parsed, 3, "v1,v2,..."));
    const result = (await api.admin(`/matches/${matchId}/dice`, { values })) as { queued: number };
    ctx.out(`queued ${result.queued} dice value(s) for match ${matchId}`);
    return;
  }
  if (action === "grant") {
    const subject = resolveSubject(ctx, requireFlag(parsed, "subject"));
    const coins = flagInt(parsed, "coins");
    const diamonds = flagInt(parsed, "diamonds");
    if (coins === undefined && diamonds === undefined) {
      throw new UsageError("grant needs --coins and/or --diamonds");
    }
    const result = (await api.admin("/wallet/grant", {
      subject,
      ...(coins === undefined ? {} : { coins }),
      ...(diamonds === undefined ? {} : { diamonds }),
    })) as { coins: number; diamonds: number; granted: { coins: number; diamonds: number } };
    ctx.out(
      `granted to ${subject}: coins=${result.coins} diamonds=${result.diamonds} granted=${JSON.stringify(result.granted)}`,
    );
    return;
  }
  if (action === "expire-turn") {
    const matchId = requirePositional(parsed, 2, "matchId");
    let result: { match_state: { phase: string; current_player_index: number; status: string } };
    try {
      result = (await api.admin(`/matches/${matchId}/expire-turn`, {})) as typeof result;
    } catch (cause) {
      if (
        cause instanceof LudoApiError &&
        cause.status === 409 &&
        cause.code === "ludo_wrong_phase"
      ) {
        throw new Error(
          `match ${matchId} is not active (already finished or not started), so there is no turn to expire. Check it with: match show ${matchId} --admin`,
        );
      }
      throw cause;
    }
    const state = result.match_state;
    ctx.out(
      `expired turn on match ${matchId}: status=${state.status} phase=${state.phase} current_player_index=${state.current_player_index}`,
    );
    return;
  }
  if (action === "surrender") {
    const matchId = requirePositional(parsed, 2, "matchId");
    const seat = flagInt(parsed, "seat");
    if (seat === undefined || seat < 0 || seat > 3) {
      throw new UsageError("surrender needs --seat <0-3>");
    }
    const result = (await api.admin(`/matches/${matchId}/surrender`, { seat })) as {
      match_state?: { phase: string; status: string; winner_order?: number[] };
    };
    const state = result.match_state;
    ctx.out(
      state
        ? `surrendered seat ${seat} on match ${matchId}: status=${state.status} phase=${state.phase} winner order (seats): ${(state.winner_order ?? []).join(" > ") || "-"}`
        : `surrendered seat ${seat} on match ${matchId}`,
    );
    return;
  }
  throw new UsageError(`Unknown admin command '${action}'`);
}
