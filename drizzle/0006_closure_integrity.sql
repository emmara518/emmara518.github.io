-- Closure integrity migration.
-- Canonical definitions for objects that previously existed only in lazy
-- bootstrap code, plus the uniqueness guarantees those flows need.

ALTER TYPE "public"."user_role" ADD VALUE IF NOT EXISTS 'assistant';
--> statement-breakpoint

CREATE TABLE IF NOT EXISTS "assistant_permissions" (
	"user_id" uuid NOT NULL REFERENCES "users"("id") ON DELETE cascade,
	"permission" text NOT NULL,
	"granted_by" uuid REFERENCES "users"("id") ON DELETE set null,
	"granted_at" timestamp with time zone DEFAULT now() NOT NULL,
	PRIMARY KEY ("user_id", "permission")
);
--> statement-breakpoint

CREATE TABLE IF NOT EXISTS "community_post_likes" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"post_id" uuid NOT NULL REFERENCES "community_posts"("id") ON DELETE cascade,
	"user_id" uuid NOT NULL REFERENCES "users"("id") ON DELETE cascade,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint

CREATE UNIQUE INDEX IF NOT EXISTS "community_post_likes_unique"
	ON "community_post_likes" ("post_id", "user_id");
--> statement-breakpoint

-- Keep at most one live invitation per email. Expired duplicates are revoked
-- first so the partial index can be created on databases with legacy rows.
UPDATE "student_invitations" AS s
SET "revoked_at" = now()
WHERE s."consumed_at" IS NULL
	AND s."revoked_at" IS NULL
	AND s."id" IN (
		SELECT ranked.id
		FROM (
			SELECT
				id,
				row_number() OVER (
					PARTITION BY email
					ORDER BY created_at DESC, id DESC
				) AS rn
			FROM "student_invitations"
			WHERE consumed_at IS NULL AND revoked_at IS NULL
		) ranked
		WHERE ranked.rn > 1
	);
--> statement-breakpoint

CREATE UNIQUE INDEX IF NOT EXISTS "student_invitations_pending_email_unique"
	ON "student_invitations" ("email")
	WHERE "consumed_at" IS NULL AND "revoked_at" IS NULL;
--> statement-breakpoint

-- Reconcile the duplicate created_by foreign key created when both the
-- boot-time schema and migration 0002 ran against the same database.
DO $$
DECLARE
	keep_name text;
	extra record;
BEGIN
	SELECT conname
	INTO keep_name
	FROM pg_constraint
	WHERE conrelid = 'public.student_invitations'::regclass
		AND contype = 'f'
		AND pg_get_constraintdef(oid) LIKE '%created_by%'
	ORDER BY conname
	LIMIT 1;

	IF keep_name IS NULL THEN
		ALTER TABLE "student_invitations"
			ADD CONSTRAINT "student_invitations_created_by_users_id_fk"
			FOREIGN KEY ("created_by") REFERENCES "users"("id") ON DELETE set null;
	ELSE
		FOR extra IN
			SELECT conname
			FROM pg_constraint
			WHERE conrelid = 'public.student_invitations'::regclass
				AND contype = 'f'
				AND conname <> keep_name
				AND pg_get_constraintdef(oid) LIKE '%created_by%'
		LOOP
			EXECUTE format(
				'ALTER TABLE "student_invitations" DROP CONSTRAINT %I',
				extra.conname
			);
		END LOOP;
	END IF;
END $$;
