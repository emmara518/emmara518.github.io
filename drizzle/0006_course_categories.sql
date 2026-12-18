CREATE TABLE IF NOT EXISTS "course_categories" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"name" text NOT NULL,
	"slug" text NOT NULL,
	"kind" text DEFAULT 'other' NOT NULL,
	"description" text,
	"price_cents" integer,
	"sort_order" integer DEFAULT 0 NOT NULL,
	"is_active" boolean DEFAULT true NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "course_categories_name_unique" UNIQUE("name"),
	CONSTRAINT "course_categories_slug_unique" UNIQUE("slug")
);--> statement-breakpoint
ALTER TABLE "courses" ADD COLUMN IF NOT EXISTS "category_id" uuid;--> statement-breakpoint
DO $$ BEGIN
	ALTER TABLE "courses" ADD CONSTRAINT "courses_category_id_course_categories_id_fk"
		FOREIGN KEY ("category_id") REFERENCES "course_categories"("id") ON DELETE set null;
EXCEPTION WHEN duplicate_object THEN NULL; END $$;--> statement-breakpoint
INSERT INTO "course_categories" ("name","slug","kind","sort_order") VALUES
	('إشتراك بالشهر','monthly','monthly',1),
	('إشتراك بالحصة','per-session','per_session',2),
	('Final Revision','final-revision','final_revision',3),
	('كورسات أخرى','other','other',4)
ON CONFLICT ("slug") DO NOTHING;
