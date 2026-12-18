-- Forum moderation: admins can remove a post and restore it.
-- Hand-written like 0002: every statement is idempotent, because the embedded
-- database built from src/db/init-sql.ts may already carry these columns.

ALTER TABLE "community_posts" ADD COLUMN IF NOT EXISTS "deleted_at" timestamp with time zone;--> statement-breakpoint
ALTER TABLE "community_posts" ADD COLUMN IF NOT EXISTS "deleted_by" uuid;--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "posts_deleted_idx" ON "community_posts" ("deleted_at");
