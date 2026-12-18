-- Study centers: the physical centers that sell course cards.
-- Written idempotently on purpose: this repository also boots an embedded
-- database from src/db/init-sql.ts, so the same objects may already exist when
-- the migration reaches a live database. Every statement is safe to re-run.

CREATE TABLE IF NOT EXISTS "centers" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"name" text NOT NULL,
	"phone" text,
	"address" text,
	"manager_name" text,
	"manager_user_id" uuid,
	"discount_percent" integer DEFAULT 0 NOT NULL,
	"notes" text DEFAULT '' NOT NULL,
	"is_active" boolean DEFAULT true NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "centers_active_idx" ON "centers" ("is_active");--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "centers_name_idx" ON "centers" ("name");--> statement-breakpoint

CREATE TABLE IF NOT EXISTS "center_groups" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"center_id" uuid NOT NULL,
	"name" text NOT NULL,
	"grade_id" uuid,
	"teacher_name" text,
	"schedule_note" text,
	"capacity" integer DEFAULT 0 NOT NULL,
	"is_active" boolean DEFAULT true NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE UNIQUE INDEX IF NOT EXISTS "center_groups_center_name_unique" ON "center_groups" ("center_id","name");--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "center_groups_center_idx" ON "center_groups" ("center_id");--> statement-breakpoint

CREATE TABLE IF NOT EXISTS "center_students" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"center_id" uuid NOT NULL,
	"group_id" uuid,
	"user_id" uuid NOT NULL,
	"coupon_id" uuid,
	"card_code" text,
	"status" text DEFAULT 'active' NOT NULL,
	"joined_at" timestamp with time zone DEFAULT now() NOT NULL,
	"replaced_from_code" text,
	"replaced_at" timestamp with time zone,
	"replaced_by" uuid,
	"notes" text DEFAULT '' NOT NULL
);
--> statement-breakpoint
CREATE UNIQUE INDEX IF NOT EXISTS "center_students_user_center_unique" ON "center_students" ("user_id","center_id");--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "center_students_center_idx" ON "center_students" ("center_id");--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "center_students_group_idx" ON "center_students" ("group_id");--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "center_students_code_idx" ON "center_students" ("card_code");--> statement-breakpoint

-- Foreign keys are added separately and guarded: the referenced tables may
-- already carry these constraints on databases booted from init-sql.ts.
DO $$ BEGIN
	ALTER TABLE "centers" ADD CONSTRAINT "centers_manager_user_id_users_id_fk" FOREIGN KEY ("manager_user_id") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE no action;
EXCEPTION WHEN duplicate_object THEN null; END $$;--> statement-breakpoint
DO $$ BEGIN
	ALTER TABLE "center_groups" ADD CONSTRAINT "center_groups_center_id_centers_id_fk" FOREIGN KEY ("center_id") REFERENCES "public"."centers"("id") ON DELETE cascade ON UPDATE no action;
EXCEPTION WHEN duplicate_object THEN null; END $$;--> statement-breakpoint
DO $$ BEGIN
	ALTER TABLE "center_groups" ADD CONSTRAINT "center_groups_grade_id_grades_id_fk" FOREIGN KEY ("grade_id") REFERENCES "public"."grades"("id") ON DELETE set null ON UPDATE no action;
EXCEPTION WHEN duplicate_object THEN null; END $$;--> statement-breakpoint
DO $$ BEGIN
	ALTER TABLE "center_students" ADD CONSTRAINT "center_students_center_id_centers_id_fk" FOREIGN KEY ("center_id") REFERENCES "public"."centers"("id") ON DELETE cascade ON UPDATE no action;
EXCEPTION WHEN duplicate_object THEN null; END $$;--> statement-breakpoint
DO $$ BEGIN
	ALTER TABLE "center_students" ADD CONSTRAINT "center_students_group_id_center_groups_id_fk" FOREIGN KEY ("group_id") REFERENCES "public"."center_groups"("id") ON DELETE set null ON UPDATE no action;
EXCEPTION WHEN duplicate_object THEN null; END $$;--> statement-breakpoint
DO $$ BEGIN
	ALTER TABLE "center_students" ADD CONSTRAINT "center_students_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;
EXCEPTION WHEN duplicate_object THEN null; END $$;--> statement-breakpoint
DO $$ BEGIN
	ALTER TABLE "center_students" ADD CONSTRAINT "center_students_coupon_id_coupons_id_fk" FOREIGN KEY ("coupon_id") REFERENCES "public"."coupons"("id") ON DELETE set null ON UPDATE no action;
EXCEPTION WHEN duplicate_object THEN null; END $$;--> statement-breakpoint
DO $$ BEGIN
	ALTER TABLE "center_students" ADD CONSTRAINT "center_students_replaced_by_users_id_fk" FOREIGN KEY ("replaced_by") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE no action;
EXCEPTION WHEN duplicate_object THEN null; END $$;--> statement-breakpoint

-- Center cards are the existing course_access coupons, tagged with the center
-- and the group they were printed for.
ALTER TABLE "coupons" ADD COLUMN IF NOT EXISTS "center_id" uuid;--> statement-breakpoint
ALTER TABLE "coupons" ADD COLUMN IF NOT EXISTS "center_group_id" uuid;--> statement-breakpoint
ALTER TABLE "coupons" ADD COLUMN IF NOT EXISTS "batch_label" text;--> statement-breakpoint
DO $$ BEGIN
	ALTER TABLE "coupons" ADD CONSTRAINT "coupons_center_id_centers_id_fk" FOREIGN KEY ("center_id") REFERENCES "public"."centers"("id") ON DELETE set null ON UPDATE no action;
EXCEPTION WHEN duplicate_object THEN null; END $$;--> statement-breakpoint
DO $$ BEGIN
	ALTER TABLE "coupons" ADD CONSTRAINT "coupons_center_group_id_center_groups_id_fk" FOREIGN KEY ("center_group_id") REFERENCES "public"."center_groups"("id") ON DELETE set null ON UPDATE no action;
EXCEPTION WHEN duplicate_object THEN null; END $$;
