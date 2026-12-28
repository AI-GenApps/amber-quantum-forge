import { type Problem, pilots } from "@repo/duo-protocol";
export interface Env {
  ROOMS: DurableObjectNamespace;
  PARTIES?: DurableObjectNamespace;
  PARTY_MAX?: number;
  PARTY_GAME?: string;
  DUO_METRICS?: Queue;
  METRICS_ENV?: "staging" | "production";
  POSTHOG_REGION?: "us" | "eu";
  POSTHOG_PROJECT_TOKEN?: string;
  BUDGET: RateLimit;
  GAMES: string;
  ROLLOUT: number;
  ICE: string;
  TURN_KEY_ID?: string;
  TURN_KEY_API_TOKEN?: string;
}
export const games = (env: Pick<Env, "GAMES">) =>
  pilots.filter((g) => env.GAMES.split(",").includes(g));
export const json = (data: unknown, status = 200) =>
  Response.json(data, { status, headers: { "Cache-Control": "no-store" } });
export const fail = (error: Problem, status = 400) => json({ error }, status);
export const random = () =>
  crypto.randomUUID().replaceAll("-", "") + crypto.randomUUID().replaceAll("-", "");
export async function digest(value: string) {
  const bytes = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(value));
  return Array.from(new Uint8Array(bytes), (b) => b.toString(16).padStart(2, "0")).join("");
}
