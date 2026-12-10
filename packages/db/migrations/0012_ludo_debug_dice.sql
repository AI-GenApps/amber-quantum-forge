CREATE TABLE "ludo_debug_dice" (
	"app_id" text NOT NULL,
	"environment" text NOT NULL,
	"match_id" text NOT NULL,
	"values" jsonb NOT NULL,
	"updated_at" timestamp DEFAULT now() NOT NULL,
	CONSTRAINT "ludo_debug_dice_app_id_environment_match_id_pk" PRIMARY KEY("app_id","environment","match_id"),
	CONSTRAINT "ludo_debug_dice_environment_check" CHECK ("environment" IN ('debug', 'staging'))
);
--> statement-breakpoint
ALTER TABLE "ludo_debug_dice" ADD CONSTRAINT "ludo_debug_dice_match_fk" FOREIGN KEY ("app_id","environment","match_id") REFERENCES "public"."ludo_matches"("app_id","environment","match_id") ON DELETE cascade ON UPDATE no action;