ALTER TABLE "users" ADD COLUMN "email_verified_at" timestamp with time zone;--> statement-breakpoint
ALTER TABLE "users" ADD COLUMN "verify_token_hash" text;--> statement-breakpoint
ALTER TABLE "users" ADD COLUMN "verify_token_expires_at" timestamp with time zone;--> statement-breakpoint
ALTER TABLE "users" ADD COLUMN "verify_email_sent_at" timestamp with time zone;
UPDATE "users" SET "email_verified_at" = now() WHERE "email_verified_at" IS NULL;