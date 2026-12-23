CREATE TABLE "external_job_postings" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"source_api" varchar(50) NOT NULL,
	"external_id" varchar(150) NOT NULL,
	"company_name" varchar NOT NULL,
	"title" varchar NOT NULL,
	"role_category" "job_role_category",
	"location" varchar,
	"employment_type" varchar,
	"deadline_at" timestamp with time zone,
	"original_url" varchar,
	"summary_text" text,
	"raw_payload" jsonb,
	"synced_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "external_jobs_source_uk" UNIQUE("source_api","external_id")
);
--> statement-breakpoint
CREATE TABLE "job_postings" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"user_id" uuid NOT NULL,
	"external_job_id" uuid,
	"company_name" varchar(150) NOT NULL,
	"position_title" varchar(150) NOT NULL,
	"role_category" "job_role_category" DEFAULT 'DEV' NOT NULL,
	"source_url" varchar(500),
	"raw_content" text NOT NULL,
	"required_skills" jsonb DEFAULT '[]'::jsonb NOT NULL,
	"main_tasks" jsonb DEFAULT '[]'::jsonb NOT NULL,
	"qualifications" jsonb DEFAULT '[]'::jsonb NOT NULL,
	"preferred_qualifications" jsonb DEFAULT '[]'::jsonb NOT NULL,
	"deadline_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	"deleted_at" timestamp with time zone
);
--> statement-breakpoint
ALTER TABLE "job_postings" ADD CONSTRAINT "job_postings_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "job_postings" ADD CONSTRAINT "job_postings_external_job_id_external_job_postings_id_fk" FOREIGN KEY ("external_job_id") REFERENCES "public"."external_job_postings"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "external_jobs_title_idx" ON "external_job_postings" USING btree ("title");--> statement-breakpoint
CREATE INDEX "external_jobs_role_deadline_idx" ON "external_job_postings" USING btree ("role_category","deadline_at");--> statement-breakpoint
CREATE INDEX "external_jobs_deadline_idx" ON "external_job_postings" USING btree ("deadline_at");--> statement-breakpoint
CREATE INDEX "jobs_user_url_idx" ON "job_postings" USING btree ("user_id","source_url") WHERE "job_postings"."source_url" IS NOT NULL AND "job_postings"."deleted_at" IS NULL;--> statement-breakpoint
CREATE UNIQUE INDEX "jobs_user_external_uk" ON "job_postings" USING btree ("user_id","external_job_id") WHERE "job_postings"."external_job_id" IS NOT NULL AND "job_postings"."deleted_at" IS NULL;