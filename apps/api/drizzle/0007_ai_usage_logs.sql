CREATE TYPE "public"."ai_call_status" AS ENUM('SUCCESS', 'RATE_LIMITED', 'TIMEOUT', 'ERROR');--> statement-breakpoint
CREATE TYPE "public"."ai_feature_type" AS ENUM('STAR_CHAT', 'GITHUB_STAR', 'PORTFOLIO_STAR', 'TAGGING', 'JOB_PARSE', 'GAP_MATCH', 'DRAFT', 'FACT_CHECK', 'MOCK_INTERVIEW_TURN', 'MOCK_INTERVIEW_REPORT');--> statement-breakpoint
CREATE TABLE "ai_usage_logs" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"user_id" uuid,
	"feature_type" "ai_feature_type" NOT NULL,
	"model_name" varchar(100) NOT NULL,
	"tokens_in" integer DEFAULT 0 NOT NULL,
	"tokens_out" integer DEFAULT 0 NOT NULL,
	"latency_ms" integer NOT NULL,
	"status" "ai_call_status" NOT NULL,
	"http_status_code" integer,
	"warning_count" integer,
	"error_message" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "ai_usage_logs" ADD CONSTRAINT "ai_usage_logs_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "ai_usage_logs_user_created_idx" ON "ai_usage_logs" USING btree ("user_id","created_at");--> statement-breakpoint
CREATE INDEX "ai_usage_logs_feature_created_idx" ON "ai_usage_logs" USING btree ("feature_type","created_at");--> statement-breakpoint
CREATE INDEX "ai_usage_logs_status_created_idx" ON "ai_usage_logs" USING btree ("status","created_at");