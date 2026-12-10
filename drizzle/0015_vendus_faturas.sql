ALTER TABLE "orders" ADD COLUMN "vendus_document_id" bigint;--> statement-breakpoint
ALTER TABLE "orders" ADD COLUMN "invoice_attempts" integer DEFAULT 0 NOT NULL;--> statement-breakpoint
ALTER TABLE "orders" ADD COLUMN "invoice_error" text;--> statement-breakpoint
ALTER TABLE "orders" ADD COLUMN "invoice_locked_at" timestamp with time zone;