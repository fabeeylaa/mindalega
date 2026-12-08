CREATE TYPE "public"."follow_up_plan" AS ENUM('tidak_perlu', '1_minggu', '2_minggu', '1_bulan');--> statement-breakpoint
CREATE TYPE "public"."user_role" AS ENUM('pasien', 'psikolog');--> statement-breakpoint
CREATE TABLE "consultation_results" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"booking_id" uuid NOT NULL,
	"user_id" uuid NOT NULL,
	"psychologist_id" text NOT NULL,
	"summary" text NOT NULL,
	"advice" text NOT NULL,
	"tasks" jsonb DEFAULT '[]'::jsonb NOT NULL,
	"follow_up" "follow_up_plan" DEFAULT 'tidak_perlu' NOT NULL,
	"follow_up_note" text,
	"progress_score" integer,
	"read_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "consultation_results_booking_id_unique" UNIQUE("booking_id")
);
--> statement-breakpoint
CREATE TABLE "notifications" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"user_id" uuid NOT NULL,
	"type" text NOT NULL,
	"title" text NOT NULL,
	"body" text NOT NULL,
	"result_id" uuid,
	"read_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "users" ADD COLUMN "role" "user_role" DEFAULT 'pasien' NOT NULL;--> statement-breakpoint
ALTER TABLE "users" ADD COLUMN "psychologist_id" text;--> statement-breakpoint
ALTER TABLE "consultation_results" ADD CONSTRAINT "consultation_results_booking_id_bookings_id_fk" FOREIGN KEY ("booking_id") REFERENCES "public"."bookings"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "consultation_results" ADD CONSTRAINT "consultation_results_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "consultation_results" ADD CONSTRAINT "consultation_results_psychologist_id_psychologists_id_fk" FOREIGN KEY ("psychologist_id") REFERENCES "public"."psychologists"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "notifications" ADD CONSTRAINT "notifications_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "notifications" ADD CONSTRAINT "notifications_result_id_consultation_results_id_fk" FOREIGN KEY ("result_id") REFERENCES "public"."consultation_results"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "results_user_idx" ON "consultation_results" USING btree ("user_id","created_at");--> statement-breakpoint
CREATE INDEX "results_psych_idx" ON "consultation_results" USING btree ("psychologist_id","created_at");--> statement-breakpoint
CREATE INDEX "notif_user_idx" ON "notifications" USING btree ("user_id","created_at");--> statement-breakpoint
ALTER TABLE "users" ADD CONSTRAINT "users_psychologist_id_psychologists_id_fk" FOREIGN KEY ("psychologist_id") REFERENCES "public"."psychologists"("id") ON DELETE no action ON UPDATE no action;