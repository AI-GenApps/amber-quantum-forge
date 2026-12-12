-- Usernames: every live player gets a valid, unique name before the unique index is created.
-- Valid = 3-20 characters of A-Z a-z 0-9 _, starting with a letter or digit. Rows that were
-- anonymised by account deletion ("deleted:" uids, all named "Deleted player") are left alone.
-- Account kinds are not stored, so the `guest_` prefix is not applied here; the profile
-- endpoints add it (guests) or drop it (linked accounts) the next time the player loads.
UPDATE "chess_players" AS p
SET "nickname" = CASE
      WHEN length(c.cleaned) >= 3 THEN c.cleaned
      ELSE 'player' || lpad((abs(hashtext(p."uid")::bigint) % 10000)::text, 4, '0')
    END,
    "updated_at" = now()
FROM (
  SELECT "uid",
         left(
           regexp_replace(
             regexp_replace(regexp_replace(btrim("nickname"), '\s+', '_', 'g'), '[^A-Za-z0-9_]', '', 'g'),
             '^_+', ''),
           20) AS cleaned
  FROM "chess_players"
  WHERE "uid" NOT LIKE 'deleted:%'
) AS c
WHERE p."uid" = c."uid"
  AND p."uid" NOT LIKE 'deleted:%'
  AND p."nickname" !~ '^[A-Za-z0-9][A-Za-z0-9_]{2,19}$';
--> statement-breakpoint
-- The oldest player keeps a contested name (case-insensitive); the others get the smallest free
-- number appended, shortening the name so it stays within 20 characters.
DO $$
DECLARE
  r record;
  n integer;
  candidate text;
BEGIN
  FOR r IN
    SELECT "uid", "nickname"
    FROM (
      SELECT "uid", "nickname", "created_at",
             row_number() OVER (PARTITION BY lower("nickname") ORDER BY "created_at", "uid") AS rn
      FROM "chess_players"
      WHERE "uid" NOT LIKE 'deleted:%'
    ) AS ranked
    WHERE rn > 1
    ORDER BY "created_at", "uid"
  LOOP
    n := 1;
    LOOP
      candidate := left(r."nickname", 20 - length(n::text)) || n::text;
      EXIT WHEN NOT EXISTS (
        SELECT 1 FROM "chess_players"
        WHERE lower("nickname") = lower(candidate) AND "uid" NOT LIKE 'deleted:%'
      );
      n := n + 1;
    END LOOP;
    UPDATE "chess_players" SET "nickname" = candidate, "updated_at" = now() WHERE "uid" = r."uid";
  END LOOP;
END
$$;
--> statement-breakpoint
CREATE UNIQUE INDEX "chess_players_nickname_live_idx" ON "chess_players" USING btree (lower("nickname")) WHERE "chess_players"."uid" NOT LIKE 'deleted:%';
