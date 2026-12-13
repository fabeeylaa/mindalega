CREATE TYPE "public"."payment_status" AS ENUM('berhasil', 'gagal', 'refund');--> statement-breakpoint
CREATE TYPE "public"."payment_type" AS ENUM('langganan', 'konsultasi');--> statement-breakpoint
CREATE TYPE "public"."psychologist_status" AS ENUM('menunggu', 'aktif', 'nonaktif');--> statement-breakpoint
ALTER TYPE "public"."user_role" ADD VALUE 'admin';--> statement-breakpoint
CREATE TABLE "campus_partners" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"name" text NOT NULL,
	"email_domain" text NOT NULL,
	"monthly_quota" integer DEFAULT 100 NOT NULL,
	"sessions_per_student" integer DEFAULT 2 NOT NULL,
	"contract_value" integer DEFAULT 0 NOT NULL,
	"active" boolean DEFAULT true NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "campus_partners_email_domain_unique" UNIQUE("email_domain")
);
--> statement-breakpoint
CREATE TABLE "payments" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"user_id" uuid NOT NULL,
	"type" "payment_type" NOT NULL,
	"amount" integer NOT NULL,
	"method" text,
	"status" "payment_status" DEFAULT 'berhasil' NOT NULL,
	"booking_id" uuid,
	"psychologist_id" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "bookings" ADD COLUMN "campus_id" uuid;--> statement-breakpoint
ALTER TABLE "psychologists" ADD COLUMN "status" "psychologist_status" DEFAULT 'aktif' NOT NULL;--> statement-breakpoint
ALTER TABLE "psychologists" ADD COLUMN "license_number" text;--> statement-breakpoint
ALTER TABLE "psychologists" ADD COLUMN "verified_at" timestamp with time zone;--> statement-breakpoint
ALTER TABLE "psychologists" ADD COLUMN "created_at" timestamp with time zone DEFAULT now() NOT NULL;--> statement-breakpoint
ALTER TABLE "subscriptions" ADD COLUMN "canceled_at" timestamp with time zone;--> statement-breakpoint
ALTER TABLE "users" ADD COLUMN "campus_id" uuid;--> statement-breakpoint
ALTER TABLE "payments" ADD CONSTRAINT "payments_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "payments" ADD CONSTRAINT "payments_booking_id_bookings_id_fk" FOREIGN KEY ("booking_id") REFERENCES "public"."bookings"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "payments" ADD CONSTRAINT "payments_psychologist_id_psychologists_id_fk" FOREIGN KEY ("psychologist_id") REFERENCES "public"."psychologists"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "payments_created_idx" ON "payments" USING btree ("created_at");--> statement-breakpoint
CREATE INDEX "payments_user_idx" ON "payments" USING btree ("user_id");--> statement-breakpoint
ALTER TABLE "bookings" ADD CONSTRAINT "bookings_campus_id_campus_partners_id_fk" FOREIGN KEY ("campus_id") REFERENCES "public"."campus_partners"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "users" ADD CONSTRAINT "users_campus_id_campus_partners_id_fk" FOREIGN KEY ("campus_id") REFERENCES "public"."campus_partners"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "bookings_campus_idx" ON "bookings" USING btree ("campus_id","date");