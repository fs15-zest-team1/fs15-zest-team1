ALTER TABLE "job_postings" ADD COLUMN "client_request_id" uuid;--> statement-breakpoint
ALTER TABLE "job_postings" ADD COLUMN "client_request_hash" varchar(64);--> statement-breakpoint
ALTER TABLE "job_postings" ADD CONSTRAINT "jobs_user_request_uk" UNIQUE("user_id","client_request_id");