-- Essay questions and their review log, prepaid lectures, session revocation.
--
-- Hand-written like 0002–0004, idempotent, safe defaults, no backfill:
-- every column added here defaults to "not set", so existing rows keep the
-- behaviour they had before this migration.

CREATE TABLE IF NOT EXISTS "essay_questions" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"subject_id" uuid,
	"exam_id" uuid,
	"prompt" text NOT NULL,
	"max_score" integer DEFAULT 10 NOT NULL,
	"review_due_at" timestamp with time zone,
	"is_active" boolean DEFAULT true NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
DO $$ BEGIN
	IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'essay_questions_subject_id_fkey') THEN
		ALTER TABLE "essay_questions" ADD CONSTRAINT "essay_questions_subject_id_fkey" FOREIGN KEY ("subject_id") REFERENCES "subjects"("id") ON DELETE set null;
	END IF;
END $$;--> statement-breakpoint
DO $$ BEGIN
	IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'essay_questions_exam_id_fkey') THEN
		ALTER TABLE "essay_questions" ADD CONSTRAINT "essay_questions_exam_id_fkey" FOREIGN KEY ("exam_id") REFERENCES "exams"("id") ON DELETE set null;
	END IF;
END $$;--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "essay_questions_due_idx" ON "essay_questions" ("review_due_at");--> statement-breakpoint

CREATE TABLE IF NOT EXISTS "essay_reviews" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"question_id" uuid NOT NULL,
	"student_id" uuid NOT NULL,
	"reviewer_id" uuid,
	"decision" text DEFAULT 'pending' NOT NULL,
	"score" integer,
	"note" text DEFAULT '' NOT NULL,
	"reviewed_at" timestamp with time zone DEFAULT now() NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
DO $$ BEGIN
	IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'essay_reviews_question_id_fkey') THEN
		ALTER TABLE "essay_reviews" ADD CONSTRAINT "essay_reviews_question_id_fkey" FOREIGN KEY ("question_id") REFERENCES "essay_questions"("id") ON DELETE cascade;
	END IF;
END $$;--> statement-breakpoint
DO $$ BEGIN
	IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'essay_reviews_student_id_fkey') THEN
		ALTER TABLE "essay_reviews" ADD CONSTRAINT "essay_reviews_student_id_fkey" FOREIGN KEY ("student_id") REFERENCES "users"("id") ON DELETE cascade;
	END IF;
END $$;--> statement-breakpoint
DO $$ BEGIN
	IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'essay_reviews_reviewer_id_fkey') THEN
		ALTER TABLE "essay_reviews" ADD CONSTRAINT "essay_reviews_reviewer_id_fkey" FOREIGN KEY ("reviewer_id") REFERENCES "users"("id") ON DELETE set null;
	END IF;
END $$;--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "essay_reviews_question_idx" ON "essay_reviews" ("question_id");--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "essay_reviews_student_idx" ON "essay_reviews" ("student_id");--> statement-breakpoint

ALTER TABLE "lessons" ADD COLUMN IF NOT EXISTS "is_prepaid" boolean DEFAULT false NOT NULL;--> statement-breakpoint
ALTER TABLE "lessons" ADD COLUMN IF NOT EXISTS "prepaid_price_cents" integer DEFAULT 0 NOT NULL;--> statement-breakpoint

ALTER TABLE "sessions" ADD COLUMN IF NOT EXISTS "revoked_at" timestamp with time zone;--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "sessions_revoked_idx" ON "sessions" ("revoked_at");
