CREATE TABLE "solitaire_daily_results" (
	"uid" text NOT NULL,
	"date" text NOT NULL,
	"variant" text NOT NULL,
	"seed" bigint NOT NULL,
	"moves" integer NOT NULL,
	"time_ms" integer NOT NULL,
	"score" integer NOT NULL,
	"move_list" text NOT NULL,
	"created_at" timestamp DEFAULT now() NOT NULL,
	CONSTRAINT "solitaire_daily_results_pkey" PRIMARY KEY("uid","date","variant"),
	CONSTRAINT "solitaire_daily_results_moves_check" CHECK ("moves" >= 1),
	CONSTRAINT "solitaire_daily_results_time_check" CHECK ("time_ms" >= 0)
);
--> statement-breakpoint
CREATE TABLE "solitaire_players" (
	"uid" text PRIMARY KEY NOT NULL,
	"display_name" text NOT NULL,
	"created_at" timestamp DEFAULT now() NOT NULL,
	"updated_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "solitaire_saves" (
	"uid" text PRIMARY KEY NOT NULL,
	"schema_version" integer NOT NULL,
	"payload" jsonb NOT NULL,
	"revision" integer DEFAULT 1 NOT NULL,
	"updated_at" timestamp DEFAULT now() NOT NULL,
	CONSTRAINT "solitaire_saves_revision_check" CHECK ("revision" >= 1),
	CONSTRAINT "solitaire_saves_schema_version_check" CHECK ("schema_version" >= 1)
);
--> statement-breakpoint
CREATE INDEX "solitaire_daily_results_board_idx" ON "solitaire_daily_results" USING btree ("date","variant","moves","time_ms","created_at");