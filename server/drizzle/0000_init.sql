CREATE TYPE "public"."booking_status" AS ENUM('akan_datang', 'selesai', 'dibatalkan');--> statement-breakpoint
CREATE TYPE "public"."garden_kind" AS ENUM('bunga_mint', 'daun_teal', 'batu_peach', 'embun_lilac', 'kelopak_peach');--> statement-breakpoint
CREATE TYPE "public"."mood" AS ENUM('tenang', 'biasa', 'cemas', 'sedih', 'kewalahan');--> statement-breakpoint
CREATE TYPE "public"."day_period" AS ENUM('pagi', 'siang', 'malam');--> statement-breakpoint
CREATE TYPE "public"."subscription_plan" AS ENUM('free', 'trial', 'plus');--> statement-breakpoint
CREATE TYPE "public"."screening_level" AS ENUM('ringan', 'sedang', 'butuh_ruang');--> statement-breakpoint
CREATE TYPE "public"."session_mode" AS ENUM('video', 'chat');--> statement-breakpoint
CREATE TABLE "bookings" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"user_id" uuid NOT NULL,
	"psychologist_id" text NOT NULL,
	"date" date NOT NULL,
	"time_slot" text NOT NULL,
	"period" "day_period" NOT NULL,
	"mode" "session_mode" NOT NULL,
	"status" "booking_status" DEFAULT 'akan_datang' NOT NULL,
	"share_summary" boolean DEFAULT true NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "conversation_messages" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"conversation_id" uuid NOT NULL,
	"sender" text NOT NULL,
	"text" text NOT NULL,
	"time" text NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "conversations" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"user_id" uuid NOT NULL,
	"psychologist_id" text NOT NULL,
	"unread_count" integer DEFAULT 0 NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "garden_elements" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"user_id" uuid NOT NULL,
	"date" date NOT NULL,
	"mood" "mood" NOT NULL,
	"kind" "garden_kind" NOT NULL,
	"x" real NOT NULL,
	"z" real NOT NULL,
	"rotation" real NOT NULL,
	"scale" real NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "journal_messages" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"user_id" uuid NOT NULL,
	"role" text NOT NULL,
	"text" text NOT NULL,
	"timestamp" text NOT NULL,
	"suggest_psychologist" boolean DEFAULT false NOT NULL,
	"urgent_support" boolean DEFAULT false NOT NULL,
	"chips" text[],
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "mood_checkins" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"user_id" uuid NOT NULL,
	"date" date NOT NULL,
	"mood" "mood" NOT NULL,
	"note" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "psychologists" (
	"id" text PRIMARY KEY NOT NULL,
	"name" text NOT NULL,
	"degree" text NOT NULL,
	"specialization" text NOT NULL,
	"topics" text[] DEFAULT '{}' NOT NULL,
	"feeling_ids" text[] DEFAULT '{}' NOT NULL,
	"rating" real DEFAULT 0 NOT NULL,
	"review_count" integer DEFAULT 0 NOT NULL,
	"experience_years" integer DEFAULT 0 NOT NULL,
	"session_count" integer DEFAULT 0 NOT NULL,
	"price" integer NOT NULL,
	"original_price" integer,
	"campus_covered" boolean DEFAULT false NOT NULL,
	"campus_label" text,
	"online" boolean DEFAULT false NOT NULL,
	"formats" text[] DEFAULT '{"chat","video"}' NOT NULL,
	"photo" text NOT NULL,
	"bio" text NOT NULL,
	"next_slot" text NOT NULL,
	"sort_order" integer DEFAULT 0 NOT NULL
);
--> statement-breakpoint
CREATE TABLE "screening_results" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"user_id" uuid NOT NULL,
	"answers" jsonb NOT NULL,
	"total_score" integer NOT NULL,
	"level" "screening_level" NOT NULL,
	"headline" text NOT NULL,
	"summary" text NOT NULL,
	"recommendation" text NOT NULL,
	"completed_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "subscriptions" (
	"user_id" uuid PRIMARY KEY NOT NULL,
	"plan" "subscription_plan" DEFAULT 'free' NOT NULL,
	"trial_used" boolean DEFAULT false NOT NULL,
	"started_at" date,
	"ends_at" date,
	"payment_method" text,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "users" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"email" text,
	"password_hash" text,
	"name" text DEFAULT 'Dina' NOT NULL,
	"is_guest" boolean DEFAULT false NOT NULL,
	"alias_name" text DEFAULT 'Senja #402' NOT NULL,
	"onboarding_done" boolean DEFAULT false NOT NULL,
	"anonymous_mode" boolean DEFAULT false NOT NULL,
	"reduce_motion_pref" boolean DEFAULT false NOT NULL,
	"reminder_enabled" boolean DEFAULT true NOT NULL,
	"share_summary" boolean DEFAULT true NOT NULL,
	"daily_journal_count" integer DEFAULT 0 NOT NULL,
	"daily_journal_date" date,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "users_email_unique" UNIQUE("email")
);
--> statement-breakpoint
ALTER TABLE "bookings" ADD CONSTRAINT "bookings_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "bookings" ADD CONSTRAINT "bookings_psychologist_id_psychologists_id_fk" FOREIGN KEY ("psychologist_id") REFERENCES "public"."psychologists"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "conversation_messages" ADD CONSTRAINT "conversation_messages_conversation_id_conversations_id_fk" FOREIGN KEY ("conversation_id") REFERENCES "public"."conversations"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "conversations" ADD CONSTRAINT "conversations_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "conversations" ADD CONSTRAINT "conversations_psychologist_id_psychologists_id_fk" FOREIGN KEY ("psychologist_id") REFERENCES "public"."psychologists"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "garden_elements" ADD CONSTRAINT "garden_elements_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "journal_messages" ADD CONSTRAINT "journal_messages_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "mood_checkins" ADD CONSTRAINT "mood_checkins_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "screening_results" ADD CONSTRAINT "screening_results_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "subscriptions" ADD CONSTRAINT "subscriptions_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "bookings_user_idx" ON "bookings" USING btree ("user_id");--> statement-breakpoint
CREATE INDEX "conv_msg_idx" ON "conversation_messages" USING btree ("conversation_id","created_at");--> statement-breakpoint
CREATE UNIQUE INDEX "conversation_user_psych_uq" ON "conversations" USING btree ("user_id","psychologist_id");--> statement-breakpoint
CREATE INDEX "garden_user_idx" ON "garden_elements" USING btree ("user_id");--> statement-breakpoint
CREATE INDEX "journal_user_idx" ON "journal_messages" USING btree ("user_id","created_at");--> statement-breakpoint
CREATE UNIQUE INDEX "mood_user_date_uq" ON "mood_checkins" USING btree ("user_id","date");--> statement-breakpoint
CREATE INDEX "screening_user_idx" ON "screening_results" USING btree ("user_id","completed_at");