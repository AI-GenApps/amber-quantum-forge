CREATE TABLE IF NOT EXISTS "chess_training_daily" (
	"uid" text NOT NULL,
	"date" text NOT NULL,
	"generator_version" integer NOT NULL,
	"accuracy" integer NOT NULL,
	"duration_ms" integer NOT NULL,
	"placement" text NOT NULL,
	"created_at" timestamp DEFAULT now() NOT NULL,
	CONSTRAINT "chess_training_daily_uid_date_pk" PRIMARY KEY("uid","date"),
	CONSTRAINT "chess_training_daily_accuracy_check" CHECK ("accuracy" BETWEEN 0 AND 100)
);
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "chess_training_daily_rank_idx" ON "chess_training_daily" USING btree ("date","accuracy" DESC,"duration_ms");
