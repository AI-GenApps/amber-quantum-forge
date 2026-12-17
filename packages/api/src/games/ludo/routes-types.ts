import type { GameTokenVerifier } from "../tokens";
import type { LudoAccountData } from "./account-data";
import type { LudoMatchAccessEraser, LudoMatchViewEraser } from "./account-match-views";
import type { LudoAdminAuthorizer } from "./admin-auth";
import type { AdMobVerifierKeyProvider } from "./admob-ssv";
import type { LudoEconomyStore } from "./economy-store";
import type { MatchViewPublisher } from "./match-view-publisher";
import type { RevenueCatClient } from "./revenuecat-client";
import type { LudoStore } from "./store";

/**
 * Shared dependency shape for the Ludo route modules (`routes.ts` and
 * `wallet-routes.ts`), split into its own file so neither route module
 * needs to import the other just for this type.
 */
export interface LudoRouteDependencies {
  signSessionToken: (environment: string, subject: string) => Promise<string>;
  verifyGameToken: GameTokenVerifier;
  store: LudoStore;
  /**
   * Task 22's realtime fanout. Optional so existing call sites/tests that
   * do not care about fanout keep compiling unchanged; `createLudoRoutes`
   * falls back to a `NullMatchViewPublisher` (no-op) when omitted.
   */
  matchViewPublisher?: MatchViewPublisher;
  /** Task 26b's wallet/progression/inventory store. Optional for the same
   * reason as `matchViewPublisher`: existing tests that only exercise
   * match/room/matchmaking routes keep compiling with an in-memory
   * fallback. */
  economyStore?: LudoEconomyStore;
  /** Task 26d: shared secret the RevenueCat dashboard's webhook
   * Authorization header must match. `undefined` means unconfigured —
   * every webhook call is then rejected (never "accept anything"). */
  revenueCatWebhookSecret?: string;
  /** Task 26d: RevenueCat REST client for `POST .../revenuecat/sync`.
   * Optional; `createLudoRoutes` falls back to `NullRevenueCatClient`. */
  revenueCatClient?: RevenueCatClient;
  /** Task 26h: AdMob SSV verifier-key lookup. Optional; defaults to the
   * HTTP provider that fetches Google's published keys. Tests inject a fake
   * so no network call is made. */
  admobKeyProvider?: AdMobVerifierKeyProvider;
  /** Task 26h: the AdMob ad unit ids (numeric, or `ca-app-pub-x/y`) whose
   * callbacks grant coins or diamonds. When set, the signed `ad_unit` decides
   * the reward type; when unset, `custom_data` does (never in production). */
  admobAdUnitIds?: { coins?: string; diamonds?: string };
  /** DEBUG/STAGING-ONLY admin routes (`admin-routes.ts`): decides whether an
   * API-token uid is an admin. Optional; defaults to the Firebase-claim /
   * `ADMIN_UIDS` authorizer. Tests inject a fake. */
  adminAuthorizer?: LudoAdminAuthorizer;
  /** `DELETE /account`: erases the player's Ludo data. Optional only with the
   * in-memory economy store; otherwise the route answers 503 without it. */
  accountData?: LudoAccountData;
  /** `DELETE /account`: what happens to the sign-in itself. Optional; defaults
   * to the platform remover shared with chess. Tests inject a fake. */
  removeIdentity?: (uid: string) => Promise<void>;
  /** `DELETE /account`: removes a finished match's realtime mirror. */
  eraseMatchView?: LudoMatchViewEraser;
  /** `DELETE /account`: removes the player's access document from matches still being played. */
  eraseMatchAccess?: LudoMatchAccessEraser;
}
