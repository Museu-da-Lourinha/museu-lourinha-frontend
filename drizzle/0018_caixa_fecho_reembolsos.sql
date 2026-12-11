CREATE TYPE "public"."credit_note_status" AS ENUM('pendente', 'emitida', 'sem-documento');--> statement-breakpoint
CREATE TYPE "public"."till_movement_kind" AS ENUM('entrada', 'saida', 'reembolso');--> statement-breakpoint
CREATE TYPE "public"."till_status" AS ENUM('aberta', 'fechada');--> statement-breakpoint
CREATE TABLE "credit_notes" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"number" bigint GENERATED ALWAYS AS IDENTITY (sequence name "credit_notes_number_seq" INCREMENT BY 1 MINVALUE 1 MAXVALUE 9223372036854775807 START WITH 1 CACHE 1),
	"pos_sale_id" uuid,
	"order_id" uuid,
	"status" "credit_note_status" DEFAULT 'pendente' NOT NULL,
	"amount_cents" integer NOT NULL,
	"reason" text NOT NULL,
	"refund_method" text NOT NULL,
	"lines" jsonb NOT NULL,
	"till_session_id" uuid,
	"staff_email" text NOT NULL,
	"document_ref" text,
	"vendus_document_id" bigint,
	"attempts" integer DEFAULT 0 NOT NULL,
	"error" text,
	"locked_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "credit_notes_number_unique" UNIQUE("number")
);
--> statement-breakpoint
CREATE TABLE "till_movements" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"session_id" uuid NOT NULL,
	"kind" "till_movement_kind" NOT NULL,
	"amount_cents" integer NOT NULL,
	"reason" text NOT NULL,
	"credit_note_id" uuid,
	"staff_email" text NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "till_sessions" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"number" bigint GENERATED ALWAYS AS IDENTITY (sequence name "till_sessions_number_seq" INCREMENT BY 1 MINVALUE 1 MAXVALUE 9223372036854775807 START WITH 1 CACHE 1),
	"status" "till_status" DEFAULT 'aberta' NOT NULL,
	"opening_float_cents" integer NOT NULL,
	"opened_at" timestamp with time zone DEFAULT now() NOT NULL,
	"opened_by" text NOT NULL,
	"closed_at" timestamp with time zone,
	"closed_by" text,
	"counted_cents" integer,
	"expected_cents" integer,
	"difference_cents" integer,
	"totals" jsonb,
	"note" text,
	"vendus_error" text,
	CONSTRAINT "till_sessions_number_unique" UNIQUE("number")
);
--> statement-breakpoint
ALTER TABLE "pos_sale_lines" ADD COLUMN "refunded_qty" integer DEFAULT 0 NOT NULL;--> statement-breakpoint
ALTER TABLE "pos_sales" ADD COLUMN "till_session_id" uuid;--> statement-breakpoint
ALTER TABLE "till_movements" ADD CONSTRAINT "till_movements_session_id_till_sessions_id_fk" FOREIGN KEY ("session_id") REFERENCES "public"."till_sessions"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "credit_notes_sale_idx" ON "credit_notes" USING btree ("pos_sale_id");--> statement-breakpoint
CREATE INDEX "credit_notes_order_idx" ON "credit_notes" USING btree ("order_id");--> statement-breakpoint
CREATE INDEX "till_movements_session_idx" ON "till_movements" USING btree ("session_id");--> statement-breakpoint
CREATE UNIQUE INDEX "till_sessions_one_open_idx" ON "till_sessions" USING btree ("status") WHERE status = 'aberta';--> statement-breakpoint
CREATE INDEX "pos_sales_till_idx" ON "pos_sales" USING btree ("till_session_id");