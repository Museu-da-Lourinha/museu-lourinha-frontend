ALTER TABLE "member_payments" ADD COLUMN "invoice_ref" text;--> statement-breakpoint
ALTER TABLE "member_payments" ADD COLUMN "invoiced_at" timestamp with time zone;--> statement-breakpoint
ALTER TABLE "member_payments" ADD COLUMN "vendus_document_id" bigint;--> statement-breakpoint
ALTER TABLE "member_payments" ADD COLUMN "invoice_attempts" integer DEFAULT 0 NOT NULL;--> statement-breakpoint
ALTER TABLE "member_payments" ADD COLUMN "invoice_error" text;--> statement-breakpoint
ALTER TABLE "member_payments" ADD COLUMN "invoice_locked_at" timestamp with time zone;