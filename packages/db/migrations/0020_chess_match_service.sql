ALTER TABLE "chess_matches" ADD COLUMN "bot_color" text;--> statement-breakpoint
ALTER TABLE "chess_matches" ADD COLUMN "bot_persona" jsonb;--> statement-breakpoint
ALTER TABLE "chess_matchmaking_tickets" ADD COLUMN "idempotency_key" text;--> statement-breakpoint
ALTER TABLE "chess_rooms" ADD COLUMN "idempotency_key" text;--> statement-breakpoint
CREATE UNIQUE INDEX "chess_matchmaking_tickets_idempotency_idx" ON "chess_matchmaking_tickets" USING btree ("uid","idempotency_key") WHERE "chess_matchmaking_tickets"."idempotency_key" IS NOT NULL;--> statement-breakpoint
CREATE UNIQUE INDEX "chess_rooms_idempotency_idx" ON "chess_rooms" USING btree ("host_uid","idempotency_key") WHERE "chess_rooms"."idempotency_key" IS NOT NULL;--> statement-breakpoint
ALTER TABLE "chess_matches" ADD CONSTRAINT "chess_matches_bot_color_check" CHECK ("bot_color" IS NULL OR "bot_color" IN ('white', 'black'));--> statement-breakpoint
ALTER TABLE "chess_matches" ADD CONSTRAINT "chess_matches_bot_persona_check" CHECK (("bot_color" IS NULL) = ("bot_persona" IS NULL));