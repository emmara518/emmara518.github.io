ALTER TABLE "courses" ADD COLUMN IF NOT EXISTS "price_before_discount" integer;--> statement-breakpoint
ALTER TABLE "courses" ADD COLUMN IF NOT EXISTS "have_certificate" boolean DEFAULT false NOT NULL;--> statement-breakpoint
ALTER TABLE "courses" ADD COLUMN IF NOT EXISTS "updated_at" timestamp with time zone DEFAULT now() NOT NULL;
