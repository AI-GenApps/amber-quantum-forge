import type { Context, MiddlewareHandler } from "hono";
import { Hono } from "hono";
import { verifyApiToken } from "../../routes/auth-tokens";
import { accountKindFor, removeSolitaireIdentity, type SolitaireIdentityRemover } from "./account";
import { MAX_RESULT_BODY_BYTES, MAX_SAVE_BODY_BYTES, type SolitaireAccountWire } from "./contracts";
import { DrizzleSolitaireStore } from "./drizzle-store";
import { SolitaireError } from "./errors";
import { SolitaireService } from "./service";
import {
  asObject,
  parseDailyResultInput,
  parseLeaderboardLimit,
  parseSaveInput,
  parseVariant,
} from "./validation";

/** The verified caller: the API token's uid and its Firebase sign-in provider claim. */
interface SolitaireSession {
  uid: string;
  provider: string | null;
}

export interface SolitaireRouteDependencies {
  service: SolitaireService;
  /** Resolves the Bearer API JWT to the caller, or null. Defaults to `verifyApiToken`. */
  authenticate?: (authorization: string | undefined) => Promise<SolitaireSession | null>;
  /** Removes the platform rows and Firebase user of a deleted account. Defaults to the real one. */
  removeIdentity?: SolitaireIdentityRemover;
}

const defaultAuthenticate = async (
  authorization: string | undefined,
): Promise<SolitaireSession | null> => {
  const verification = await verifyApiToken(authorization);
  if (!verification.ok) return null;
  const subject = verification.payload.sub;
  if (typeof subject !== "string" || subject.length === 0 || subject.length > 128) return null;
  const provider = verification.payload.provider;
  return { uid: subject, provider: typeof provider === "string" ? provider : null };
};

/** Reads a JSON object body, refusing anything larger than `limit` bytes with 413. */
async function readJson(c: Context, limit: number): Promise<Record<string, unknown>> {
  const tooLarge = () =>
    new SolitaireError(
      413,
      "solitaire_payload_too_large",
      `The request body exceeds ${limit} bytes`,
    );
  const declared = Number(c.req.header("Content-Length") ?? "0");
  if (Number.isFinite(declared) && declared > limit) throw tooLarge();
  const text = await c.req.text();
  if (new TextEncoder().encode(text).length > limit) throw tooLarge();
  let raw: unknown;
  try {
    raw = JSON.parse(text);
  } catch {
    throw new SolitaireError(400, "solitaire_invalid_request", "The body must be valid JSON");
  }
  return asObject(raw);
}

export function createSolitaireRoutes(dependencies: SolitaireRouteDependencies): Hono {
  const { service } = dependencies;
  const authenticate = dependencies.authenticate ?? defaultAuthenticate;
  const removeIdentity = dependencies.removeIdentity ?? removeSolitaireIdentity;
  const routes = new Hono();

  routes.onError((error, c) => {
    if (error instanceof SolitaireError) return c.json(error.response(), error.status);
    console.error("solitaire route error", error);
    const unexpected = new SolitaireError(
      503,
      "solitaire_unavailable",
      "Solitaire online is temporarily unavailable",
    );
    return c.json(unexpected.response(), unexpected.status);
  });

  const requireAuth: MiddlewareHandler = async (c, next) => {
    const session = await authenticate(c.req.header("Authorization"));
    if (!session) {
      throw new SolitaireError(
        401,
        "solitaire_authentication_required",
        "A valid API access token is required",
      );
    }
    c.set("uid" as never, session.uid as never);
    c.set("provider" as never, session.provider as never);
    await next();
  };
  for (const path of ["/profile", "/save", "/daily/*", "/account"]) routes.use(path, requireAuth);

  const uidOf = (c: Context): string => c.get("uid" as never) as string;
  const accountOf = (c: Context): SolitaireAccountWire => ({
    kind: accountKindFor(uidOf(c), c.get("provider" as never) as string | null),
  });

  routes.get("/profile", async (c) =>
    c.json({ profile: await service.getProfile(uidOf(c)), account: accountOf(c) }),
  );
  routes.put("/profile", async (c) => {
    const body = await readJson(c, MAX_RESULT_BODY_BYTES);
    return c.json({ profile: await service.setDisplayName(uidOf(c), body), account: accountOf(c) });
  });

  // `save` is null (and the client sends baseRevision 0) until the first accepted write.
  routes.get("/save", async (c) => c.json({ save: await service.getSave(uidOf(c)) }));
  routes.put("/save", async (c) => {
    const input = parseSaveInput(await readJson(c, MAX_SAVE_BODY_BYTES));
    return c.json({ save: await service.putSave(uidOf(c), input) });
  });

  routes.post("/daily/result", async (c) => {
    const input = parseDailyResultInput(await readJson(c, MAX_RESULT_BODY_BYTES));
    return c.json(await service.submitDaily(uidOf(c), input), 201);
  });
  routes.get("/daily/leaderboard", async (c) => {
    const variant = parseVariant(c.req.query("variant"));
    const date = service.leaderboardDate(c.req.query("date"));
    const limit = parseLeaderboardLimit(c.req.query("limit"));
    return c.json(await service.leaderboard(uidOf(c), date, variant, limit));
  });

  // Idempotent: removes every Solitaire row of the uid, then the platform rows and the Firebase
  // guest user; repeating the call, or calling it for a player without data, is a no-op.
  routes.delete("/account", async (c) => {
    const uid = uidOf(c);
    await service.deleteAccount(uid);
    try {
      await removeIdentity(uid);
    } catch (error) {
      console.error("solitaire account deletion: identity removal failed", error);
      throw new SolitaireError(
        503,
        "solitaire_account_deletion_incomplete",
        "Your Solitaire data was deleted but the sign-in account could not be removed yet; try again",
      );
    }
    return c.json({ deleted: true });
  });

  return routes;
}

let configured: SolitaireService | undefined;

/** The production wiring: Drizzle store, system clock. */
export function configuredSolitaireService(): SolitaireService {
  configured ??= new SolitaireService({ store: new DrizzleSolitaireStore() });
  return configured;
}

export function createConfiguredSolitaireRoutes(): Hono {
  return createSolitaireRoutes({ service: configuredSolitaireService() });
}
