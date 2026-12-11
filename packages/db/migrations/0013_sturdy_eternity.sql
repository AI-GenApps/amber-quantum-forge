CREATE TABLE "chess_match_events" (
	"match_id" text NOT NULL,
	"seq" integer NOT NULL,
	"type" text NOT NULL,
	"actor_uid" text,
	"client_id" text,
	"payload" jsonb NOT NULL,
	"created_at" timestamp DEFAULT now() NOT NULL,
	CONSTRAINT "chess_match_events_match_id_seq_pk" PRIMARY KEY("match_id","seq")
);
--> statement-breakpoint
CREATE TABLE "chess_matches" (
	"id" text PRIMARY KEY NOT NULL,
	"white_uid" text NOT NULL,
	"black_uid" text NOT NULL,
	"base_seconds" integer NOT NULL,
	"increment_seconds" integer NOT NULL,
	"status" text DEFAULT 'active' NOT NULL,
	"result" text,
	"reason" text,
	"fen" text NOT NULL,
	"moves_uci" text DEFAULT '' NOT NULL,
	"pgn" text DEFAULT '' NOT NULL,
	"white_ms" integer NOT NULL,
	"black_ms" integer NOT NULL,
	"turn_started_at" timestamp NOT NULL,
	"deadline_at" timestamp,
	"seq" integer DEFAULT 0 NOT NULL,
	"rated" boolean DEFAULT true NOT NULL,
	"origin" text NOT NULL,
	"draw_offer_by" text,
	"rematch_offer_by" text,
	"rematch_match_id" text,
	"white_rating_before" integer NOT NULL,
	"black_rating_before" integer NOT NULL,
	"white_rating_after" integer,
	"black_rating_after" integer,
	"created_at" timestamp DEFAULT now() NOT NULL,
	"updated_at" timestamp DEFAULT now() NOT NULL,
	CONSTRAINT "chess_matches_status_check" CHECK ("status" IN ('active', 'finished', 'aborted')),
	CONSTRAINT "chess_matches_origin_check" CHECK ("origin" IN ('quickmatch', 'room', 'rematch')),
	CONSTRAINT "chess_matches_result_check" CHECK ("result" IS NULL OR "result" IN ('1-0', '0-1', '1/2-1/2')),
	CONSTRAINT "chess_matches_time_control_check" CHECK ("base_seconds" >= 0 AND "increment_seconds" >= 0 AND ("base_seconds" > 0 OR "increment_seconds" = 0))
);
--> statement-breakpoint
CREATE TABLE "chess_matchmaking_tickets" (
	"id" text PRIMARY KEY NOT NULL,
	"uid" text NOT NULL,
	"base_seconds" integer NOT NULL,
	"increment_seconds" integer NOT NULL,
	"rated" boolean DEFAULT true NOT NULL,
	"rating" integer NOT NULL,
	"status" text DEFAULT 'waiting' NOT NULL,
	"match_id" text,
	"created_at" timestamp DEFAULT now() NOT NULL,
	"updated_at" timestamp DEFAULT now() NOT NULL,
	CONSTRAINT "chess_matchmaking_tickets_status_check" CHECK ("status" IN ('waiting', 'matched', 'cancelled', 'expired'))
);
--> statement-breakpoint
CREATE TABLE "chess_players" (
	"uid" text PRIMARY KEY NOT NULL,
	"nickname" text NOT NULL,
	"rating" integer DEFAULT 1200 NOT NULL,
	"games" integer DEFAULT 0 NOT NULL,
	"created_at" timestamp DEFAULT now() NOT NULL,
	"updated_at" timestamp DEFAULT now() NOT NULL,
	CONSTRAINT "chess_players_rating_check" CHECK ("rating" >= 100),
	CONSTRAINT "chess_players_games_check" CHECK ("games" >= 0)
);
--> statement-breakpoint
CREATE TABLE "chess_rooms" (
	"code" text PRIMARY KEY NOT NULL,
	"host_uid" text NOT NULL,
	"guest_uid" text,
	"base_seconds" integer NOT NULL,
	"increment_seconds" integer NOT NULL,
	"rated" boolean DEFAULT false NOT NULL,
	"host_color" text DEFAULT 'random' NOT NULL,
	"status" text DEFAULT 'open' NOT NULL,
	"match_id" text,
	"expires_at" timestamp NOT NULL,
	"created_at" timestamp DEFAULT now() NOT NULL,
	CONSTRAINT "chess_rooms_status_check" CHECK ("status" IN ('open', 'matched', 'cancelled', 'expired')),
	CONSTRAINT "chess_rooms_host_color_check" CHECK ("host_color" IN ('white', 'black', 'random'))
);
--> statement-breakpoint
ALTER TABLE "chess_match_events" ADD CONSTRAINT "chess_match_events_match_fk" FOREIGN KEY ("match_id") REFERENCES "public"."chess_matches"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX "chess_match_events_client_id_unique" ON "chess_match_events" USING btree ("match_id","client_id");--> statement-breakpoint
CREATE INDEX "chess_matches_white_idx" ON "chess_matches" USING btree ("white_uid","status");--> statement-breakpoint
CREATE INDEX "chess_matches_black_idx" ON "chess_matches" USING btree ("black_uid","status");--> statement-breakpoint
CREATE INDEX "chess_matches_deadline_idx" ON "chess_matches" USING btree ("status","deadline_at");--> statement-breakpoint
CREATE INDEX "chess_matchmaking_tickets_queue_idx" ON "chess_matchmaking_tickets" USING btree ("status","base_seconds","increment_seconds","rated","created_at");--> statement-breakpoint
CREATE INDEX "chess_matchmaking_tickets_uid_idx" ON "chess_matchmaking_tickets" USING btree ("uid","status");--> statement-breakpoint
CREATE INDEX "chess_players_rating_idx" ON "chess_players" USING btree ("rating");--> statement-breakpoint
CREATE INDEX "chess_rooms_host_idx" ON "chess_rooms" USING btree ("host_uid","status");--> statement-breakpoint
CREATE INDEX "chess_rooms_expiry_idx" ON "chess_rooms" USING btree ("status","expires_at");