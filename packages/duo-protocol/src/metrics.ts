import { z } from "zod";
import { pilots } from "./games";

export const endpoint = "/api/duo/v1/metrics";
const game = z.enum(pilots);
const failure = z.enum([
  "invalid_invite",
  "incompatible",
  "unavailable",
  "claimed",
  "expired",
  "limited",
  "timeout",
  "network",
  "left",
  "unsupported",
  "cancelled",
  "latency",
]);
const duration = z.int().min(0).max(7200000);
const event = z.enum([
  "multiplayer_selected",
  "invite_created",
  "invite_opened",
  "join_attempted",
  "connection_established",
  "connection_failed",
  "both_players_ready",
  "connection_interrupted",
  "reconnect_succeeded",
  "reconnect_failed",
  "game_started",
  "round_completed",
  "game_completed",
  "game_abandoned",
  "rematch_requested",
  "game_switched",
  "multiplayer_session_ended",
]);
export const metric = z
  .strictObject({
    event,
    distinct_id: z.uuidv4(),
    properties: z.strictObject({
      game: z.union([game, z.literal("unknown")]),
      role: z.enum(["host", "guest"]),
      path: z.enum(["direct", "turn", "unknown"]),
      previous_game: game.optional(),
      failure: failure.optional(),
      setup_ms: duration.optional(),
      recovery_ms: duration.optional(),
      duration_ms: duration.optional(),
      mean_rtt_ms: z.int().min(0).max(2000).optional(),
      sent_bytes: z.int().nonnegative().optional(),
      received_bytes: z.int().nonnegative().optional(),
      reconnects: z.int().nonnegative().optional(),
      round: z.int().min(1).max(1000).optional(),
    }),
  })
  .refine((m) =>
    m.properties.role === "host"
      ? !["invite_opened", "join_attempted"].includes(m.event)
      : ![
          "multiplayer_selected",
          "invite_created",
          "both_players_ready",
          "game_started",
          "round_completed",
          "game_completed",
          "game_abandoned",
          "game_switched",
        ].includes(m.event),
  );
export type Metric = z.infer<typeof metric>;
export type Failure = z.infer<typeof failure>;
export const queuedMetric = z.strictObject({
  environment: z.enum(["staging", "production"]),
  uuid: z.uuidv4(),
  data: metric,
});
