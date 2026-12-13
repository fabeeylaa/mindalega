CREATE TYPE "public"."risk_level" AS ENUM('tinggi', 'krisis');--> statement-breakpoint
CREATE TYPE "public"."risk_source" AS ENUM('jurnal', 'skrining');--> statement-breakpoint
CREATE TYPE "public"."risk_status" AS ENUM('baru', 'ditangani');--> statement-breakpoint
CREATE TABLE "risk_signals" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"user_id" uuid NOT NULL,
	"psychologist_id" text NOT NULL,
	"source" "risk_source" NOT NULL,
	"level" "risk_level" NOT NULL,
	"reason" text NOT NULL,
	"excerpt" text,
	"journal_message_id" uuid,
	"screening_id" uuid,
	"status" "risk_status" DEFAULT 'baru' NOT NULL,
	"handled_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "notifications" ADD COLUMN "risk_signal_id" uuid;--> statement-breakpoint
ALTER TABLE "risk_signals" ADD CONSTRAINT "risk_signals_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "risk_signals" ADD CONSTRAINT "risk_signals_psychologist_id_psychologists_id_fk" FOREIGN KEY ("psychologist_id") REFERENCES "public"."psychologists"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "risk_signals" ADD CONSTRAINT "risk_signals_journal_message_id_journal_messages_id_fk" FOREIGN KEY ("journal_message_id") REFERENCES "public"."journal_messages"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "risk_signals" ADD CONSTRAINT "risk_signals_screening_id_screening_results_id_fk" FOREIGN KEY ("screening_id") REFERENCES "public"."screening_results"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "risk_psych_idx" ON "risk_signals" USING btree ("psychologist_id","status","created_at");--> statement-breakpoint
CREATE INDEX "risk_user_idx" ON "risk_signals" USING btree ("user_id","created_at");--> statement-breakpoint
ALTER TABLE "notifications" ADD CONSTRAINT "notifications_risk_signal_id_risk_signals_id_fk" FOREIGN KEY ("risk_signal_id") REFERENCES "public"."risk_signals"("id") ON DELETE cascade ON UPDATE no action;