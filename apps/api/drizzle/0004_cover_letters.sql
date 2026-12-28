CREATE TABLE "cover_letters" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"application_id" uuid NOT NULL,
	"question_order" integer DEFAULT 1 NOT NULL,
	"question_text" text NOT NULL,
	"char_limit" integer DEFAULT 700 NOT NULL,
	"include_spaces" boolean DEFAULT true NOT NULL,
	"content" text DEFAULT '' NOT NULL,
	"next_citation_number" integer DEFAULT 1 NOT NULL,
	"is_ai_draft" boolean DEFAULT false NOT NULL,
	"generation_count" integer DEFAULT 0 NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "cover_letters_application_order_uk" UNIQUE("application_id","question_order"),
	CONSTRAINT "cover_letters_question_order_ck" CHECK ("cover_letters"."question_order" >= 1),
	CONSTRAINT "cover_letters_char_limit_ck" CHECK ("cover_letters"."char_limit" > 0),
	CONSTRAINT "cover_letters_next_citation_number_ck" CHECK ("cover_letters"."next_citation_number" >= 1)
);
--> statement-breakpoint
ALTER TABLE "cover_letters" ADD CONSTRAINT "cover_letters_application_id_applications_id_fk" FOREIGN KEY ("application_id") REFERENCES "public"."applications"("id") ON DELETE cascade ON UPDATE no action;