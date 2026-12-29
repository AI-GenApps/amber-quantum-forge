CREATE TABLE "ludo_friend_members" (
	"app_id" text NOT NULL,
	"environment" text NOT NULL,
	"table_id" uuid NOT NULL,
	"subject" text NOT NULL,
	"member_id" uuid NOT NULL,
	"status" text NOT NULL,
	"profile_name" text NOT NULL,
	"ready_round" integer,
	"wins" integer NOT NULL,
	"last_seen" timestamp with time zone NOT NULL,
	CONSTRAINT "ludo_friend_members_app_id_environment_table_id_subject_pk" PRIMARY KEY("app_id","environment","table_id","subject"),
	CONSTRAINT "ludo_friend_status" CHECK (status in ('pending','approved'))
);
--> statement-breakpoint
CREATE TABLE "ludo_friend_tables" (
	"app_id" text NOT NULL,
	"environment" text NOT NULL,
	"table_id" uuid NOT NULL,
	"owner_subject" text NOT NULL,
	"mode" text NOT NULL,
	"code" text NOT NULL,
	"expires_at" timestamp with time zone NOT NULL,
	"round" integer NOT NULL,
	"current_match_id" text,
	"games_played" integer NOT NULL,
	"revision" integer NOT NULL,
	CONSTRAINT "ludo_friend_tables_app_id_environment_table_id_pk" PRIMARY KEY("app_id","environment","table_id")
);
--> statement-breakpoint
ALTER TABLE "ludo_matches" ADD COLUMN "friend_table_id" uuid;--> statement-breakpoint
ALTER TABLE "ludo_matches" ADD COLUMN "friend_pause" jsonb;--> statement-breakpoint
ALTER TABLE "ludo_friend_members" ADD CONSTRAINT "ludo_friend_members_table_fk" FOREIGN KEY ("app_id","environment","table_id") REFERENCES "public"."ludo_friend_tables"("app_id","environment","table_id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "ludo_friend_lookup" ON "ludo_friend_members" USING btree ("app_id","environment","subject");--> statement-breakpoint
CREATE UNIQUE INDEX "ludo_friend_code" ON "ludo_friend_tables" USING btree ("app_id","environment","code");--> statement-breakpoint
CREATE INDEX "ludo_matches_friend_table" ON "ludo_matches" USING btree ("app_id","environment","friend_table_id");