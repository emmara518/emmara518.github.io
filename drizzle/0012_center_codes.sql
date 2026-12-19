CREATE TABLE IF NOT EXISTS "center_codes" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
  "code" text NOT NULL UNIQUE,
  "course_id" uuid NOT NULL REFERENCES "courses"("id") ON DELETE CASCADE,
  "center_name" text DEFAULT '' NOT NULL,
  "max_uses" integer DEFAULT 1 NOT NULL,
  "used_count" integer DEFAULT 0 NOT NULL,
  "expires_at" timestamptz,
  "created_by" uuid REFERENCES "users"("id") ON DELETE SET NULL,
  "created_at" timestamptz DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "center_codes_course_idx" ON "center_codes" ("course_id");
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "center_code_uses" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
  "code_id" uuid NOT NULL REFERENCES "center_codes"("id") ON DELETE CASCADE,
  "user_id" uuid NOT NULL REFERENCES "users"("id") ON DELETE CASCADE,
  "used_at" timestamptz DEFAULT now() NOT NULL,
  CONSTRAINT "center_code_uses_unique" UNIQUE("code_id","user_id")
);
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "center_code_uses_user_idx" ON "center_code_uses" ("user_id");
