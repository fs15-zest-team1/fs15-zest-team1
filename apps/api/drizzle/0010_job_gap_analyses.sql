CREATE TABLE "job_gap_analyses" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"application_id" uuid NOT NULL,
	"overall_fit_score" integer NOT NULL,
	"radar_scores" jsonb NOT NULL,
	"requirement_checks" jsonb NOT NULL,
	"recommended_experiences" jsonb NOT NULL,
	"analysis_input_hash" varchar(64) NOT NULL,
	"analyzed_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "job_gap_analyses_application_uk" UNIQUE("application_id"),
	CONSTRAINT "job_gap_analyses_score_ck" CHECK ("job_gap_analyses"."overall_fit_score" BETWEEN 0 AND 100)
);
--> statement-breakpoint
ALTER TABLE "job_gap_analyses" ADD CONSTRAINT "job_gap_analyses_application_id_applications_id_fk" FOREIGN KEY ("application_id") REFERENCES "public"."applications"("id") ON DELETE cascade ON UPDATE no action;