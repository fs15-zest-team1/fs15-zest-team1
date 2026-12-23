CREATE TYPE "public"."application_status" AS ENUM('INTERESTED', 'APPLIED', 'DOC_PASSED', 'INTERVIEW', 'ACCEPTED', 'REJECTED', 'WITHDRAWN');--> statement-breakpoint
CREATE TYPE "public"."schedule_type" AS ENUM('DOC_DEADLINE', 'CODING_TEST', 'ASSIGNMENT_PORTFOLIO', 'APTITUDE_TEST', 'FIRST_INTERVIEW', 'SECOND_INTERVIEW', 'RESULT_ANNOUNCEMENT', 'ETC');--> statement-breakpoint
CREATE TABLE "application_schedules" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"application_id" uuid NOT NULL,
	"user_id" uuid NOT NULL,
	"schedule_type" "schedule_type" NOT NULL,
	"title" varchar(150) NOT NULL,
	"scheduled_at" timestamp with time zone,
	"ends_at" timestamp with time zone,
	"location_or_link" varchar(500),
	"memo" text,
	"is_auto_generated" boolean DEFAULT false NOT NULL,
	"is_completed" boolean DEFAULT false NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "application_schedules_dates_ck" CHECK ("application_schedules"."ends_at" IS NULL OR ("application_schedules"."scheduled_at" IS NOT NULL AND "application_schedules"."scheduled_at" <= "application_schedules"."ends_at")),
	CONSTRAINT "chk_auto_deadline" CHECK (NOT "application_schedules"."is_auto_generated" OR ("application_schedules"."schedule_type" = 'DOC_DEADLINE' AND "application_schedules"."scheduled_at" IS NOT NULL))
);
--> statement-breakpoint
CREATE TABLE "application_status_histories" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"application_id" uuid NOT NULL,
	"sequence_no" integer NOT NULL,
	"from_status" "application_status",
	"to_status" "application_status" NOT NULL,
	"memo" text,
	"changed_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "application_status_histories_application_sequence_uk" UNIQUE("application_id","sequence_no"),
	CONSTRAINT "application_status_histories_sequence_ck" CHECK ("application_status_histories"."sequence_no" >= 1)
);
--> statement-breakpoint
CREATE TABLE "applications" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"user_id" uuid NOT NULL,
	"job_posting_id" uuid NOT NULL,
	"current_status" "application_status" DEFAULT 'INTERESTED' NOT NULL,
	"applied_at" timestamp with time zone,
	"closed_at" timestamp with time zone,
	"notes" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	"deleted_at" timestamp with time zone,
	CONSTRAINT "applications_job_posting_uk" UNIQUE("job_posting_id")
);
--> statement-breakpoint
ALTER TABLE "application_schedules" ADD CONSTRAINT "application_schedules_application_id_applications_id_fk" FOREIGN KEY ("application_id") REFERENCES "public"."applications"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "application_schedules" ADD CONSTRAINT "application_schedules_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "application_status_histories" ADD CONSTRAINT "application_status_histories_application_id_applications_id_fk" FOREIGN KEY ("application_id") REFERENCES "public"."applications"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "applications" ADD CONSTRAINT "applications_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "applications" ADD CONSTRAINT "applications_job_posting_id_job_postings_id_fk" FOREIGN KEY ("job_posting_id") REFERENCES "public"."job_postings"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX "uq_application_auto_deadline" ON "application_schedules" USING btree ("application_id") WHERE "application_schedules"."is_auto_generated" = TRUE AND "application_schedules"."schedule_type" = 'DOC_DEADLINE';--> statement-breakpoint
CREATE INDEX "application_schedules_application_idx" ON "application_schedules" USING btree ("application_id");--> statement-breakpoint
CREATE INDEX "application_schedules_user_scheduled_idx" ON "application_schedules" USING btree ("user_id","scheduled_at");--> statement-breakpoint
CREATE INDEX "application_status_histories_application_idx" ON "application_status_histories" USING btree ("application_id");--> statement-breakpoint
CREATE INDEX "applications_user_status_idx" ON "applications" USING btree ("user_id","current_status");--> statement-breakpoint
CREATE INDEX "applications_user_active_idx" ON "applications" USING btree ("user_id") WHERE "applications"."deleted_at" IS NULL;