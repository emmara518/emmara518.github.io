CREATE TABLE IF NOT EXISTS "watch_events" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
  "user_id" uuid NOT NULL REFERENCES "users"("id") ON DELETE CASCADE,
  "video_id" uuid NOT NULL REFERENCES "videos"("id") ON DELETE CASCADE,
  "course_id" uuid NOT NULL REFERENCES "courses"("id") ON DELETE CASCADE,
  "kind" text DEFAULT 'open' NOT NULL,
  "watched_seconds" integer DEFAULT 0 NOT NULL,
  "created_at" timestamptz DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "watch_events_user_idx" ON "watch_events" ("user_id");
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "watch_events_video_idx" ON "watch_events" ("video_id");
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "exam_opens" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
  "user_id" uuid NOT NULL REFERENCES "users"("id") ON DELETE CASCADE,
  "exam_id" uuid NOT NULL REFERENCES "exams"("id") ON DELETE CASCADE,
  "created_at" timestamptz DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "exam_opens_user_idx" ON "exam_opens" ("user_id");
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "exam_opens_exam_idx" ON "exam_opens" ("exam_id");
