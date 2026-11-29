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

-- Keep at most one live invitation per email.
--
-- Ordering is deliberate: a still-valid invitation (expires_at > now()) always
-- outranks an expired one, then the newest wins. This preserves the newest
-- valid invitation even when a newer expired duplicate exists.
WITH live AS (
	SELECT
		id,
		row_number() OVER (
			PARTITION BY email
			ORDER BY (expires_at > now()) DESC, created_at DESC, id DESC
		) AS rn
	FROM "student_invitations"
	WHERE consumed_at IS NULL AND revoked_at IS NULL
)
UPDATE "student_invitations" AS s
SET "revoked_at" = now()
FROM live
WHERE s.id = live.id AND live.rn > 1;
--> statement-breakpoint

CREATE UNIQUE INDEX IF NOT EXISTS "student_invitations_pending_email_unique"
	ON "student_invitations" ("email")
	WHERE "consumed_at" IS NULL AND "revoked_at" IS NULL;
--> statement-breakpoint

-- Reconcile created_by to exactly ONE correct foreign key with the intended
-- delete behavior. Dropping and re-adding is deliberate: merely keeping the
-- first existing constraint could preserve a duplicate or a wrong ON DELETE
-- action. The table is small and the migration runs once.
DO $$
DECLARE
	existing record;
BEGIN
	FOR existing IN
		SELECT conname
		FROM pg_constraint
		WHERE conrelid = 'public.student_invitations'::regclass
			AND contype = 'f'
			AND pg_get_constraintdef(oid) LIKE '%created_by%'
	LOOP
		EXECUTE format(
			'ALTER TABLE "student_invitations" DROP CONSTRAINT %I',
			existing.conname
		);
	END LOOP;

	ALTER TABLE "student_invitations"
		ADD CONSTRAINT "student_invitations_created_by_users_id_fk"
		FOREIGN KEY ("created_by") REFERENCES "users"("id") ON DELETE set null;
END $$;
