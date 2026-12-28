CREATE TYPE "public"."competency_axis" AS ENUM('PROBLEM_ANALYSIS', 'DOMAIN_DESIGN', 'EXECUTION_QUALITY', 'DATA_IMPACT', 'COLLAB_COMM', 'OWNERSHIP_GROWTH');--> statement-breakpoint
CREATE TYPE "public"."experience_source_type" AS ENUM('INTERVIEW_CHAT', 'GITHUB', 'PORTFOLIO_TEXT', 'MANUAL');--> statement-breakpoint
CREATE TABLE "experience_tags" (
	"experience_id" uuid NOT NULL,
	"tag_id" uuid NOT NULL,
	"is_ai_suggested" boolean DEFAULT false NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "experience_tags_experience_id_tag_id_pk" PRIMARY KEY("experience_id","tag_id")
);
--> statement-breakpoint
CREATE TABLE "experiences" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"user_id" uuid NOT NULL,
	"title" varchar(150) NOT NULL,
	"role_title" varchar(100),
	"period_start" date,
	"period_end" date,
	"is_ongoing" boolean DEFAULT false NOT NULL,
	"tools_and_skills" jsonb DEFAULT '[]'::jsonb NOT NULL,
	"situation" text NOT NULL,
	"task" text NOT NULL,
	"action" text NOT NULL,
	"result" text NOT NULL,
	"source_type" "experience_source_type" DEFAULT 'MANUAL' NOT NULL,
	"source_url" varchar(500),
	"source_metadata" jsonb,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	"deleted_at" timestamp with time zone,
	CONSTRAINT "experiences_period_ck" CHECK ("experiences"."period_end" IS NULL OR "experiences"."period_start" IS NULL OR "experiences"."period_start" <= "experiences"."period_end"),
	CONSTRAINT "experiences_ongoing_ck" CHECK (NOT "experiences"."is_ongoing" OR "experiences"."period_end" IS NULL)
);
--> statement-breakpoint
CREATE TABLE "tags" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"name" varchar(50) NOT NULL,
	"axis" "competency_axis" NOT NULL,
	"target_category" "job_role_category",
	"description" varchar(255),
	"is_active" boolean DEFAULT true NOT NULL,
	"display_order" integer DEFAULT 0 NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "experience_tags" ADD CONSTRAINT "experience_tags_experience_id_experiences_id_fk" FOREIGN KEY ("experience_id") REFERENCES "public"."experiences"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "experience_tags" ADD CONSTRAINT "experience_tags_tag_id_tags_id_fk" FOREIGN KEY ("tag_id") REFERENCES "public"."tags"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "experiences" ADD CONSTRAINT "experiences_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "experiences_user_id_idx" ON "experiences" USING btree ("user_id");--> statement-breakpoint
CREATE INDEX "experiences_user_active_idx" ON "experiences" USING btree ("user_id") WHERE "experiences"."deleted_at" IS NULL;--> statement-breakpoint
CREATE INDEX "experiences_user_source_url_idx" ON "experiences" USING btree ("user_id","source_url") WHERE "experiences"."source_url" IS NOT NULL AND "experiences"."deleted_at" IS NULL;--> statement-breakpoint
CREATE UNIQUE INDEX "tags_name_uk" ON "tags" USING btree ("name");--> statement-breakpoint
CREATE INDEX "tags_axis_idx" ON "tags" USING btree ("axis");