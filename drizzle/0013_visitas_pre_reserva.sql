CREATE TYPE "public"."school_prebooking_status" AS ENUM('enviada', 'preenchida', 'cancelada');--> statement-breakpoint
CREATE TABLE "school_prebookings" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"token" text NOT NULL,
	"status" "school_prebooking_status" DEFAULT 'enviada' NOT NULL,
	"email" text NOT NULL,
	"phone" text NOT NULL,
	"students" integer NOT NULL,
	"visit_date" date NOT NULL,
	"activity" text NOT NULL,
	"locale" text DEFAULT 'pt' NOT NULL,
	"visit_id" uuid,
	"created_by" text,
	"sent_at" timestamp with time zone,
	"filled_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "school_prebookings_token_unique" UNIQUE("token")
);
--> statement-breakpoint
ALTER TABLE "school_prebookings" ADD CONSTRAINT "school_prebookings_visit_id_school_visits_id_fk" FOREIGN KEY ("visit_id") REFERENCES "public"."school_visits"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "school_prebookings_status_idx" ON "school_prebookings" USING btree ("status","visit_date");