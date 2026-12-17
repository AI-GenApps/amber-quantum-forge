CREATE TABLE "match_commands" (
	"game_id" text NOT NULL,
	"match_id" text NOT NULL,
	"subject" text NOT NULL,
	"command_id" text NOT NULL,
	"response" jsonb,
	"created_at" timestamp DEFAULT now() NOT NULL,
	CONSTRAINT "match_commands_game_id_match_id_subject_command_id_pk" PRIMARY KEY("game_id","match_id","subject","command_id")
);
--> statement-breakpoint
CREATE TABLE "match_deadlines" (
	"game_id" text NOT NULL,
	"kind" text NOT NULL,
	"subject_id" text NOT NULL,
	"due_at" timestamp NOT NULL,
	"version" integer DEFAULT 0 NOT NULL,
	"updated_at" timestamp DEFAULT now() NOT NULL,
	CONSTRAINT "match_deadlines_game_id_kind_subject_id_pk" PRIMARY KEY("game_id","kind","subject_id"),
	CONSTRAINT "match_deadlines_kind_check" CHECK ("kind" IN ('match', 'ticket', 'room')),
	CONSTRAINT "match_deadlines_version_check" CHECK ("version" >= 0)
);
--> statement-breakpoint
CREATE TABLE "match_events" (
	"game_id" text NOT NULL,
	"match_id" text NOT NULL,
	"seq" integer NOT NULL,
	"type" text NOT NULL,
	"seat" integer,
	"payload" jsonb NOT NULL,
	"created_at" timestamp DEFAULT now() NOT NULL,
	CONSTRAINT "match_events_game_id_match_id_seq_pk" PRIMARY KEY("game_id","match_id","seq")
);
--> statement-breakpoint
CREATE TABLE "match_request_nonces" (
	"nonce" text PRIMARY KEY NOT NULL,
	"expires_at" timestamp NOT NULL
);
--> statement-breakpoint
CREATE TABLE "match_rooms" (
	"game_id" text NOT NULL,
	"code" text NOT NULL,
	"host_subject" text NOT NULL,
	"status" text DEFAULT 'open' NOT NULL,
	"match_id" text,
	"config" jsonb NOT NULL,
	"expires_at" timestamp NOT NULL,
	"created_at" timestamp DEFAULT now() NOT NULL,
	CONSTRAINT "match_rooms_game_id_code_pk" PRIMARY KEY("game_id","code"),
	CONSTRAINT "match_rooms_status_check" CHECK ("status" IN ('open', 'matched', 'cancelled', 'expired'))
);
--> statement-breakpoint
CREATE TABLE "match_seats" (
	"game_id" text NOT NULL,
	"match_id" text NOT NULL,
	"seat" integer NOT NULL,
	"subject" text,
	"is_bot" boolean DEFAULT false NOT NULL,
	"persona" jsonb,
	"public_id" text NOT NULL,
	"missed_turns" integer DEFAULT 0 NOT NULL,
	"bot_takeover" boolean DEFAULT false NOT NULL,
	CONSTRAINT "match_seats_game_id_match_id_seat_pk" PRIMARY KEY("game_id","match_id","seat"),
	CONSTRAINT "match_seats_seat_check" CHECK ("seat" >= 0),
	CONSTRAINT "match_seats_subject_check" CHECK (("is_bot" AND "subject" IS NULL) OR (NOT "is_bot" AND "subject" IS NOT NULL))
);
--> statement-breakpoint
CREATE TABLE "match_sessions" (
	"game_id" text NOT NULL,
	"match_id" text NOT NULL,
	"queue_key" text NOT NULL,
	"status" text DEFAULT 'active' NOT NULL,
	"rated" boolean DEFAULT false NOT NULL,
	"staked" boolean DEFAULT false NOT NULL,
	"allow_bots" boolean DEFAULT false NOT NULL,
	"turn_seat" integer,
	"version" integer DEFAULT 0 NOT NULL,
	"state" jsonb NOT NULL,
	"winner_seat" integer,
	"end_reason" text,
	"created_at" timestamp DEFAULT now() NOT NULL,
	"updated_at" timestamp DEFAULT now() NOT NULL,
	"ended_at" timestamp,
	CONSTRAINT "match_sessions_game_id_match_id_pk" PRIMARY KEY("game_id","match_id"),
	CONSTRAINT "match_sessions_status_check" CHECK ("status" IN ('active', 'finished', 'aborted')),
	CONSTRAINT "match_sessions_end_reason_check" CHECK ("end_reason" IS NULL OR "end_reason" IN ('completed', 'forfeit', 'abandoned', 'timeout', 'aborted')),
	CONSTRAINT "match_sessions_version_check" CHECK ("version" >= 0)
);
--> statement-breakpoint
CREATE TABLE "match_telemetry" (
	"id" bigserial PRIMARY KEY NOT NULL,
	"game_id" text NOT NULL,
	"event" text NOT NULL,
	"match_id" text,
	"ticket_id" text,
	"subject_kind" text NOT NULL,
	"value_ms" integer,
	"reason" text,
	"meta" jsonb,
	"created_at" timestamp DEFAULT now() NOT NULL,
	CONSTRAINT "match_telemetry_subject_kind_check" CHECK ("subject_kind" IN ('human', 'bot'))
);
--> statement-breakpoint
CREATE TABLE "match_tickets" (
	"id" text PRIMARY KEY NOT NULL,
	"game_id" text NOT NULL,
	"subject" text NOT NULL,
	"queue_key" text NOT NULL,
	"rating" integer DEFAULT 0 NOT NULL,
	"allow_bots" boolean DEFAULT false NOT NULL,
	"rated" boolean DEFAULT false NOT NULL,
	"staked" boolean DEFAULT false NOT NULL,
	"status" text DEFAULT 'searching' NOT NULL,
	"match_id" text,
	"created_at" timestamp DEFAULT now() NOT NULL,
	"expires_at" timestamp NOT NULL,
	CONSTRAINT "match_tickets_status_check" CHECK ("status" IN ('searching', 'matched', 'cancelled', 'expired'))
);
--> statement-breakpoint
CREATE TABLE "relay_heartbeats" (
	"instance_id" text PRIMARY KEY NOT NULL,
	"payload" jsonb NOT NULL,
	"is_leader" boolean DEFAULT false NOT NULL,
	"updated_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "match_commands" ADD CONSTRAINT "match_commands_session_fk" FOREIGN KEY ("game_id","match_id") REFERENCES "public"."match_sessions"("game_id","match_id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "match_events" ADD CONSTRAINT "match_events_session_fk" FOREIGN KEY ("game_id","match_id") REFERENCES "public"."match_sessions"("game_id","match_id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "match_seats" ADD CONSTRAINT "match_seats_session_fk" FOREIGN KEY ("game_id","match_id") REFERENCES "public"."match_sessions"("game_id","match_id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "match_deadlines_due_idx" ON "match_deadlines" USING btree ("due_at");--> statement-breakpoint
CREATE INDEX "match_request_nonces_expiry_idx" ON "match_request_nonces" USING btree ("expires_at");--> statement-breakpoint
CREATE INDEX "match_rooms_expiry_idx" ON "match_rooms" USING btree ("status","expires_at");--> statement-breakpoint
CREATE INDEX "match_seats_subject_idx" ON "match_seats" USING btree ("game_id","subject");--> statement-breakpoint
CREATE INDEX "match_sessions_status_idx" ON "match_sessions" USING btree ("game_id","status","updated_at");--> statement-breakpoint
CREATE INDEX "match_telemetry_game_created_idx" ON "match_telemetry" USING btree ("game_id","created_at");--> statement-breakpoint
CREATE INDEX "match_telemetry_event_created_idx" ON "match_telemetry" USING btree ("event","created_at");--> statement-breakpoint
CREATE UNIQUE INDEX "match_tickets_searching_subject_unique" ON "match_tickets" USING btree ("game_id","subject") WHERE "status" = 'searching';--> statement-breakpoint
CREATE INDEX "match_tickets_queue_idx" ON "match_tickets" USING btree ("game_id","queue_key","status","created_at");--> statement-breakpoint
-- Hand-written: before the partial unique index below can exist, collapse players who already
-- have several searching Ludo tickets down to their newest one. createTicket applies the same
-- rule to a new search (it supersedes the player's other searching tickets), so an older ticket
-- cancelled here is what that code would have cancelled as well. Cancelling a searching ticket
-- never refunds anything: coin stakes are taken when a match forms, not when a ticket queues.
UPDATE "ludo_matchmaking_tickets" AS t SET "status" = 'cancelled'
WHERE t."status" = 'searching' AND EXISTS (
	SELECT 1 FROM "ludo_matchmaking_tickets" AS n
	WHERE n."environment" = t."environment" AND n."subject" = t."subject" AND n."status" = 'searching'
		AND (n."created_at", n."app_id", n."ticket_id") > (t."created_at", t."app_id", t."ticket_id")
);--> statement-breakpoint
CREATE UNIQUE INDEX "ludo_matchmaking_tickets_searching_subject_unique" ON "ludo_matchmaking_tickets" USING btree ("environment","subject") WHERE "status" = 'searching';
--> statement-breakpoint
-- Hand-written: wakes the relay scheduler (LISTEN match_deadline) whenever a deadline row is
-- written or removed. Payload is game_id || ':' || kind || ':' || subject_id (game_id and kind
-- contain no colon, so the subject id is everything after the second one); the relay re-reads the row
-- for that key, and a missing row means the timer was cleared and is dropped.
CREATE OR REPLACE FUNCTION "match_deadline_notify"() RETURNS trigger AS $$
BEGIN
	IF TG_OP = 'DELETE' THEN
		PERFORM pg_notify('match_deadline', OLD."game_id" || ':' || OLD."kind" || ':' || OLD."subject_id");
	ELSE
		PERFORM pg_notify('match_deadline', NEW."game_id" || ':' || NEW."kind" || ':' || NEW."subject_id");
	END IF;
	RETURN NULL;
END;
$$ LANGUAGE plpgsql;--> statement-breakpoint
CREATE TRIGGER "match_deadlines_notify" AFTER INSERT OR UPDATE OR DELETE ON "match_deadlines"
FOR EACH ROW EXECUTE FUNCTION "match_deadline_notify"();
