import { type Problem, pairGames } from "@repo/duo-protocol";
import type { PlayerAccount } from "./account";
export interface Env {
  ASSETS?: Fetcher;
  PLAYERS?: DurableObjectNamespace<PlayerAccount>;
  IDENTITY_ORIGIN?: string;
  ROOMS: DurableObjectNamespace;
  PARTIES?: DurableObjectNamespace;
  PARTY_MAX?: number;
  SAVED_ROOMS?: boolean;
  PARTY_GAME?: string;
  BUDGET: RateLimit;
  GAMES: string;
  MIN_APP_VERSION?: string;
  APPLE_TEAM_ID?: string;
  PLAY_SIGNING_SHA256?: string;
  ROLLOUT: number;
  ICE: string;
  TURN_KEY_ID?: string;
  TURN_KEY_API_TOKEN?: string;
}
export const games = (env: Pick<Env, "GAMES">) => {
  if (env.GAMES.trim() === "*") return [...pairGames];
  const allowed = env.GAMES.split(",");
  return pairGames.filter((g) => allowed.includes(g));
};
export const json = (data: unknown, status = 200) =>
  Response.json(data, { status, headers: { "Cache-Control": "no-store" } });
export const fail = (error: Problem, status = 400) => json({ error }, status);
export const random = () =>
  crypto.randomUUID().replaceAll("-", "") + crypto.randomUUID().replaceAll("-", "");
export async function digest(value: string) {
  const bytes = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(value));
  return Array.from(new Uint8Array(bytes), (b) => b.toString(16).padStart(2, "0")).join("");
}
