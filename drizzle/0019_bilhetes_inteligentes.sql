ALTER TABLE "ticket_types" ADD COLUMN "covers" jsonb;--> statement-breakpoint
ALTER TABLE "ticket_types" ADD COLUMN "group_of" jsonb;--> statement-breakpoint
ALTER TABLE "ticket_types" ADD COLUMN "requires_id" boolean DEFAULT false NOT NULL;