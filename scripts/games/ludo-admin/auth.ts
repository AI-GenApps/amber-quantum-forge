import type { Ctx, LudoEnv } from "./context";
import { requestJson } from "./http";
import type { CachedToken, StoredPlayer } from "./store";

const IDENTITY_TOOLKIT = "https://identitytoolkit.googleapis.com/v1";
const SECURE_TOKEN = "https://securetoken.googleapis.com/v1/token";
/** Refresh this long before a token's real expiry. */
const MARGIN_MS = 45_000;

interface FirebaseTokens {
  idToken: string;
  refreshToken: string;
  expiresInSeconds: number;
  uid: string;
}

/** Anonymous Firebase sign-up (same call the app's `signInAnonymously` makes). */
export async function firebaseSignUp(ctx: Ctx): Promise<FirebaseTokens> {
  const json = (await requestJson(
    ctx,
    `${IDENTITY_TOOLKIT}/accounts:signUp?key=${encodeURIComponent(ctx.apiKey())}`,
    "Firebase anonymous sign-up",
    { method: "POST", body: { returnSecureToken: true }, retries: 1 },
  )) as { idToken: string; refreshToken: string; expiresIn: string; localId: string };
  return {
    idToken: json.idToken,
    refreshToken: json.refreshToken,
    expiresInSeconds: Number(json.expiresIn),
    uid: json.localId,
  };
}

async function firebaseRefresh(ctx: Ctx, refreshToken: string): Promise<FirebaseTokens> {
  const json = (await requestJson(
    ctx,
    `${SECURE_TOKEN}?key=${encodeURIComponent(ctx.apiKey())}`,
    "Firebase token refresh",
    {
      method: "POST",
      headers: { "content-type": "application/x-www-form-urlencoded" },
      rawBody: `grant_type=refresh_token&refresh_token=${encodeURIComponent(refreshToken)}`,
      retries: 1,
    },
  )) as { id_token: string; refresh_token: string; expires_in: string; user_id: string };
  return {
    idToken: json.id_token,
    refreshToken: json.refresh_token,
    expiresInSeconds: Number(json.expires_in),
    uid: json.user_id,
  };
}

async function exchangeIdToken(
  ctx: Ctx,
  idToken: string,
): Promise<{ accessToken: string; expiresInSeconds: number }> {
  const json = (await requestJson(
    ctx,
    `${ctx.baseUrl}/api/auth/exchange`,
    "POST /api/auth/exchange",
    {
      method: "POST",
      body: { idToken },
      retries: 1,
    },
  )) as { accessToken: string; expiresIn: number };
  return { accessToken: json.accessToken, expiresInSeconds: json.expiresIn };
}

function valid(token: CachedToken | undefined, now: number): token is CachedToken {
  return token !== undefined && token.expiresAt - MARGIN_MS > now;
}

export function newPlayerRecord(name: string, tokens: FirebaseTokens, now: number): StoredPlayer {
  return {
    name,
    subject: tokens.uid,
    firebaseRefreshToken: tokens.refreshToken,
    idToken: { token: tokens.idToken, expiresAt: now + tokens.expiresInSeconds * 1000 },
    createdAt: new Date(now).toISOString(),
  };
}

export async function signUpPlayer(ctx: Ctx, name: string): Promise<StoredPlayer> {
  const tokens = await firebaseSignUp(ctx);
  const player = newPlayerRecord(name, tokens, ctx.now());
  ctx.store.save(player);
  return player;
}

/**
 * Token ladder for one stored player:
 * Firebase refresh token -> Firebase ID token -> API access token -> 300s game token.
 * Each rung is cached in the players file and renewed transparently before expiry.
 */
export class PlayerAuth {
  constructor(
    private readonly ctx: Ctx,
    readonly name: string,
  ) {}

  get subject(): string {
    return this.ctx.store.require(this.name).subject;
  }

  /** Drops cached tokens so the next call re-authenticates (used after a 401). */
  invalidate(): void {
    this.ctx.store.update(this.name, (player) => {
      player.gameTokens = {};
      player.apiAccessToken = undefined;
    });
  }

  /** Forces a fresh Firebase ID token (needed after custom claims changed). */
  async refreshIdToken(): Promise<string> {
    const player = this.ctx.store.require(this.name);
    const tokens = await firebaseRefresh(this.ctx, player.firebaseRefreshToken);
    const now = this.ctx.now();
    this.ctx.store.update(this.name, (stored) => {
      stored.firebaseRefreshToken = tokens.refreshToken;
      stored.idToken = { token: tokens.idToken, expiresAt: now + tokens.expiresInSeconds * 1000 };
      stored.apiAccessToken = undefined;
      stored.gameTokens = {};
    });
    return tokens.idToken;
  }

  async apiAccessToken(): Promise<string> {
    const now = this.ctx.now();
    const player = this.ctx.store.require(this.name);
    const cached = player.apiAccessToken;
    if (valid(cached, now) && cached.baseUrl === this.ctx.baseUrl) return cached.token;

    let idToken = player.idToken;
    if (!valid(idToken, now)) {
      const tokens = await firebaseRefresh(this.ctx, player.firebaseRefreshToken);
      idToken = { token: tokens.idToken, expiresAt: now + tokens.expiresInSeconds * 1000 };
      this.ctx.store.update(this.name, (stored) => {
        stored.firebaseRefreshToken = tokens.refreshToken;
        stored.idToken = idToken;
      });
    }
    const exchanged = await exchangeIdToken(this.ctx, idToken.token);
    const access = {
      token: exchanged.accessToken,
      expiresAt: now + exchanged.expiresInSeconds * 1000,
      baseUrl: this.ctx.baseUrl,
    };
    this.ctx.store.update(this.name, (stored) => {
      stored.apiAccessToken = access;
    });
    return access.token;
  }

  async gameToken(env: LudoEnv): Promise<string> {
    const now = this.ctx.now();
    const key = `${this.ctx.baseUrl}#${env}`;
    const cached = this.ctx.store.require(this.name).gameTokens?.[key];
    if (valid(cached, now)) return cached.token;

    const accessToken = await this.apiAccessToken();
    const json = (await requestJson(
      this.ctx,
      `${this.ctx.baseUrl}/api/games/ludo/${env}/session`,
      "POST session",
      { method: "POST", headers: { authorization: `Bearer ${accessToken}` }, retries: 1 },
    )) as { game_token: string; subject: string; expires_in: number };
    this.ctx.store.update(this.name, (stored) => {
      stored.gameTokens = {
        ...stored.gameTokens,
        [key]: { token: json.game_token, expiresAt: now + json.expires_in * 1000 },
      };
      stored.subject = json.subject;
    });
    return json.game_token;
  }
}
