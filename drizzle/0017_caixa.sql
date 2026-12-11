CREATE TYPE "public"."pos_method" AS ENUM('numerario', 'cartao', 'mbway');--> statement-breakpoint
CREATE TYPE "public"."pos_sale_status" AS ENUM('paga', 'anulada');--> statement-breakpoint
CREATE TABLE "pos_sale_lines" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"sale_id" uuid NOT NULL,
	"sort" integer DEFAULT 0 NOT NULL,
	"kind" text NOT NULL,
	"ref_id" text NOT NULL,
	"variant_id" uuid,
	"order_id" uuid,
	"title" text NOT NULL,
	"sku" text,
	"qty" integer NOT NULL,
	"unit_cents" integer NOT NULL,
	"total_cents" integer NOT NULL,
	"vat_rate" integer
);
--> statement-breakpoint
CREATE TABLE "pos_sales" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"number" bigint GENERATED ALWAYS AS IDENTITY (sequence name "pos_sales_number_seq" INCREMENT BY 1 MINVALUE 1 MAXVALUE 9223372036854775807 START WITH 1 CACHE 1),
	"status" "pos_sale_status" DEFAULT 'paga' NOT NULL,
	"method" "pos_method" NOT NULL,
	"total_cents" integer NOT NULL,
	"cash_given_cents" integer,
	"change_cents" integer,
	"buyer_name" text,
	"buyer_nif" text,
	"buyer_email" text,
	"staff_id" text NOT NULL,
	"staff_email" text NOT NULL,
	"invoice_ref" text,
	"invoiced_at" timestamp with time zone,
	"vendus_document_id" bigint,
	"invoice_attempts" integer DEFAULT 0 NOT NULL,
	"invoice_error" text,
	"invoice_locked_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "pos_sales_number_unique" UNIQUE("number")
);
--> statement-breakpoint
ALTER TABLE "orders" ADD COLUMN "pos_sale_id" uuid;--> statement-breakpoint
ALTER TABLE "pos_sale_lines" ADD CONSTRAINT "pos_sale_lines_sale_id_pos_sales_id_fk" FOREIGN KEY ("sale_id") REFERENCES "public"."pos_sales"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "pos_sale_lines_sale_idx" ON "pos_sale_lines" USING btree ("sale_id");--> statement-breakpoint
CREATE INDEX "pos_sales_created_idx" ON "pos_sales" USING btree ("created_at");