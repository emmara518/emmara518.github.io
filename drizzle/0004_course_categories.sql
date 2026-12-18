-- Course categories (subscription types) and course sections (المجموعات).
--
-- Hand-written like 0002/0003 and idempotent end to end: this repository also
-- boots an embedded database from src/db/init-sql.ts, so every object here may
-- already exist when the migration reaches a live database.
--
-- `course_categories` is not a free-form tag list. The reference panel groups a
-- stage's page into subscription types — إشتراك بالشهر / إشتراك بالحصة /
-- Final Revision / كورسات أخرى — so each row carries the kind, the price and
-- the order it appears in. A course belongs to at most one category.

CREATE TABLE IF NOT EXISTS "course_categories" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"name" text NOT NULL,
	"slug" text NOT NULL,
	"kind" text DEFAULT 'other' NOT NULL,
	"description" text DEFAULT '' NOT NULL,
	"price_cents" integer DEFAULT 0 NOT NULL,
	"sort_order" integer DEFAULT 0 NOT NULL,
	"is_active" boolean DEFAULT true NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE UNIQUE INDEX IF NOT EXISTS "course_categories_slug_unique" ON "course_categories" ("slug");--> statement-breakpoint
CREATE UNIQUE INDEX IF NOT EXISTS "course_categories_name_unique" ON "course_categories" ("name");--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "course_categories_sort_idx" ON "course_categories" ("sort_order");--> statement-breakpoint

CREATE TABLE IF NOT EXISTS "course_sections" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"course_id" uuid NOT NULL,
	"name" text NOT NULL,
	"description" text DEFAULT '' NOT NULL,
	"sort_order" integer DEFAULT 0 NOT NULL,
	"is_active" boolean DEFAULT true NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
DO $$ BEGIN
	IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'course_sections_course_id_fkey') THEN
		ALTER TABLE "course_sections" ADD CONSTRAINT "course_sections_course_id_fkey" FOREIGN KEY ("course_id") REFERENCES "courses"("id") ON DELETE cascade;
	END IF;
END $$;--> statement-breakpoint
CREATE UNIQUE INDEX IF NOT EXISTS "course_sections_course_name_unique" ON "course_sections" ("course_id", "name");--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "course_sections_course_idx" ON "course_sections" ("course_id", "sort_order");--> statement-breakpoint

ALTER TABLE "courses" ADD COLUMN IF NOT EXISTS "category_id" uuid;--> statement-breakpoint
DO $$ BEGIN
	IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'courses_category_id_fkey') THEN
		ALTER TABLE "courses" ADD CONSTRAINT "courses_category_id_fkey" FOREIGN KEY ("category_id") REFERENCES "course_categories"("id") ON DELETE set null;
	END IF;
END $$;--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "courses_category_idx" ON "courses" ("category_id");
