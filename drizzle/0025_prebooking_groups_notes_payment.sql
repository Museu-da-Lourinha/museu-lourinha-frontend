ALTER TYPE "public"."school_prebooking_status" ADD VALUE 'marcada';--> statement-breakpoint
ALTER TYPE "public"."school_prebooking_status" ADD VALUE 'confirmada';--> statement-breakpoint
CREATE TABLE "prebooking_notes" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"prebooking_id" uuid NOT NULL,
	"body" text NOT NULL,
	"author_id" text,
	"author_name" text NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "school_prebookings" ALTER COLUMN "activity" DROP NOT NULL;--> statement-breakpoint
ALTER TABLE "school_prebookings" ADD COLUMN "kind" text DEFAULT 'escola' NOT NULL;--> statement-breakpoint
ALTER TABLE "school_visits" ADD COLUMN "paid_at" timestamp with time zone;--> statement-breakpoint
ALTER TABLE "school_visits" ADD COLUMN "paid_by" text;--> statement-breakpoint
ALTER TABLE "prebooking_notes" ADD CONSTRAINT "prebooking_notes_prebooking_id_school_prebookings_id_fk" FOREIGN KEY ("prebooking_id") REFERENCES "public"."school_prebookings"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "prebooking_notes_prebooking_idx" ON "prebooking_notes" USING btree ("prebooking_id","created_at");