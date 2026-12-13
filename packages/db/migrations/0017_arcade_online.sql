CREATE TABLE "arcade_daily_results" (
	"uid" text NOT NULL,
	"game_id" text NOT NULL,
	"date" text NOT NULL,
	"seed" bigint NOT NULL,
	"moves" text NOT NULL,
	"score" integer NOT NULL,
	"best" integer DEFAULT 0 NOT NULL,
	"moves_count" integer NOT NULL,
	"created_at" timestamp DEFAULT now() NOT NULL,
	CONSTRAINT "arcade_daily_results_score_check" CHECK ("score" >= 0 AND "moves_count" >= 1)
);
--> statement-breakpoint
CREATE TABLE "arcade_players" (
	"uid" text NOT NULL,
	"game_id" text NOT NULL,
	"display_name" text,
	"created_at" timestamp DEFAULT now() NOT NULL,
	"updated_at" timestamp DEFAULT now() NOT NULL,
	CONSTRAINT "arcade_players_uid_game_id_pk" PRIMARY KEY("uid","game_id")
);
--> statement-breakpoint
CREATE TABLE "arcade_saves" (
	"uid" text NOT NULL,
	"game_id" text NOT NULL,
	"revision" integer NOT NULL,
	"save_version" integer NOT NULL,
	"payload" jsonb NOT NULL,
	"updated_at" timestamp DEFAULT now() NOT NULL,
	CONSTRAINT "arcade_saves_uid_game_id_pk" PRIMARY KEY("uid","game_id"),
	CONSTRAINT "arcade_saves_revision_check" CHECK ("revision" >= 1)
);
--> statement-breakpoint
CREATE UNIQUE INDEX "arcade_daily_results_player_day_idx" ON "arcade_daily_results" USING btree ("uid","game_id","date");--> statement-breakpoint
CREATE INDEX "arcade_daily_results_board_idx" ON "arcade_daily_results" USING btree ("game_id","date","score" DESC NULLS LAST);