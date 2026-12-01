CREATE TYPE "public"."school_visit_status" AS ENUM('pendente', 'confirmada', 'recusada', 'cancelada');--> statement-breakpoint
CREATE TABLE "school_visits" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"status" "school_visit_status" DEFAULT 'pendente' NOT NULL,
	"visit_date" date NOT NULL,
	"arrival" text NOT NULL,
	"end_time" text NOT NULL,
	"school_name" text NOT NULL,
	"address" text NOT NULL,
	"school_year" text NOT NULL,
	"students" integer NOT NULL,
	"companions" integer NOT NULL,
	"school_phone" text NOT NULL,
	"nif" text NOT NULL,
	"activity" text NOT NULL,
	"teacher" text NOT NULL,
	"mobile" text NOT NULL,
	"email" text NOT NULL,
	"locale" text DEFAULT 'pt' NOT NULL,
	"notes" text,
	"client_ip" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE INDEX "school_visits_status_idx" ON "school_visits" USING btree ("status","visit_date");--> statement-breakpoint
CREATE INDEX "school_visits_date_idx" ON "school_visits" USING btree ("visit_date");