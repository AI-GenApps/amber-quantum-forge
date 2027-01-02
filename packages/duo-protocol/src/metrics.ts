import { z } from "zod";
import { pairGames, tables } from "./games";

const game = z.enum([
  ...pairGames,
  ...tables,
  "sketch-guess",
  "quiz-night",
  "crazy-eights",
  "housie",
  "ludo",
  "impostor",
  "charades",
  "snakes-ladders",
]);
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
  "mode_changed",
  "room_created",
  "room_joined",
  "room_join_failed",
  "room_create_failed",
  "room_player_count_changed",
  "game_suggested",
  "game_selected",
  "room_session_ended",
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
      mode: z.enum(["one_phone", "multiple_phones"]).optional(),
      player_count: z.int().min(1).max(5).optional(),
      matches_started: z.int().nonnegative().optional(),
      matches_completed: z.int().nonnegative().optional(),
      switches: z.int().nonnegative().optional(),
      suggested_game: game.optional(),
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
      ? ![
          "invite_opened",
          "join_attempted",
          "room_joined",
          "room_join_failed",
          "game_suggested",
        ].includes(m.event)
      : ![
          "room_created",
          "room_create_failed",
          "room_player_count_changed",
          "game_selected",
          "room_session_ended",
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
