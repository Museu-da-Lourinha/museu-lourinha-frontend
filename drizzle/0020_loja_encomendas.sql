CREATE TYPE "public"."shop_delivery" AS ENUM('envio', 'levantamento');--> statement-breakpoint
CREATE TYPE "public"."shop_fulfillment" AS ENUM('novo', 'preparado', 'enviado', 'entregue');--> statement-breakpoint
CREATE TYPE "public"."shop_order_status" AS ENUM('pending', 'paid', 'expired', 'cancelled', 'refunded');--> statement-breakpoint
CREATE TYPE "public"."shop_zone_kind" AS ENUM('continente', 'acores', 'madeira', 'internacional');--> statement-breakpoint
CREATE TABLE "shop_order_lines" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"order_id" uuid NOT NULL,
	"product_id" uuid,
	"variant_id" uuid,
	"title" text NOT NULL,
	"sku" text,
	"qty" integer NOT NULL,
	"unit_cents" integer NOT NULL,
	"total_cents" integer NOT NULL,
	"vat_rate" integer NOT NULL,
	"weight_grams" integer DEFAULT 0 NOT NULL,
	"sort" integer DEFAULT 0 NOT NULL
);
--> statement-breakpoint
CREATE TABLE "shop_orders" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"number" bigint GENERATED ALWAYS AS IDENTITY (sequence name "shop_orders_number_seq" INCREMENT BY 1 MINVALUE 1 MAXVALUE 9223372036854775807 START WITH 500000001 CACHE 1),
	"access_token" text NOT NULL,
	"status" "shop_order_status" DEFAULT 'pending' NOT NULL,
	"fulfillment" "shop_fulfillment" DEFAULT 'novo' NOT NULL,
	"delivery" "shop_delivery" NOT NULL,
	"buyer_name" text NOT NULL,
	"buyer_email" text NOT NULL,
	"buyer_phone" text,
	"buyer_nif" text,
	"ship_name" text,
	"ship_address" text,
	"ship_address2" text,
	"ship_postal_code" text,
	"ship_city" text,
	"ship_country" text,
	"ship_zone_name" text,
	"weight_grams" integer DEFAULT 0 NOT NULL,
	"items_cents" integer NOT NULL,
	"shipping_cents" integer DEFAULT 0 NOT NULL,
	"total_cents" integer NOT NULL,
	"adult" boolean DEFAULT false NOT NULL,
	"note" text,
	"locale" text DEFAULT 'pt' NOT NULL,
	"client_ip" text,
	"expires_at" timestamp with time zone NOT NULL,
	"paid_at" timestamp with time zone,
	"payment_method" text,
	"payment_url" text,
	"payment_pin" text,
	"needs_attention" boolean DEFAULT false NOT NULL,
	"email_sent_at" timestamp with time zone,
	"email_attempts" integer DEFAULT 0 NOT NULL,
	"museum_notified_at" timestamp with time zone,
	"invoice_ref" text,
	"invoiced_at" timestamp with time zone,
	"vendus_document_id" bigint,
	"invoice_attempts" integer DEFAULT 0 NOT NULL,
	"invoice_error" text,
	"invoice_locked_at" timestamp with time zone,
	"tracking_code" text,
	"prepared_at" timestamp with time zone,
	"shipped_at" timestamp with time zone,
	"delivered_at" timestamp with time zone,
	"staff_note" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "shop_orders_number_unique" UNIQUE("number")
);
--> statement-breakpoint
CREATE TABLE "shop_shipping_rates" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"zone_id" uuid NOT NULL,
	"max_grams" integer NOT NULL,
	"price_cents" integer NOT NULL
);
--> statement-breakpoint
CREATE TABLE "shop_shipping_zones" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"sort" integer DEFAULT 0 NOT NULL,
	"kind" "shop_zone_kind" NOT NULL,
	"name_pt" text NOT NULL,
	"name_en" text,
	"countries" jsonb DEFAULT '[]'::jsonb NOT NULL,
	"rest" boolean DEFAULT false NOT NULL,
	"free_from_cents" integer,
	"active" boolean DEFAULT true NOT NULL
);
--> statement-breakpoint
ALTER TABLE "shop_order_lines" ADD CONSTRAINT "shop_order_lines_order_id_shop_orders_id_fk" FOREIGN KEY ("order_id") REFERENCES "public"."shop_orders"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "shop_order_lines" ADD CONSTRAINT "shop_order_lines_product_id_shop_products_id_fk" FOREIGN KEY ("product_id") REFERENCES "public"."shop_products"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "shop_order_lines" ADD CONSTRAINT "shop_order_lines_variant_id_shop_variants_id_fk" FOREIGN KEY ("variant_id") REFERENCES "public"."shop_variants"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "shop_shipping_rates" ADD CONSTRAINT "shop_shipping_rates_zone_id_shop_shipping_zones_id_fk" FOREIGN KEY ("zone_id") REFERENCES "public"."shop_shipping_zones"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "shop_order_lines_order_idx" ON "shop_order_lines" USING btree ("order_id");--> statement-breakpoint
CREATE INDEX "shop_orders_status_idx" ON "shop_orders" USING btree ("status","expires_at");--> statement-breakpoint
CREATE INDEX "shop_orders_email_idx" ON "shop_orders" USING btree (lower("buyer_email"));--> statement-breakpoint
CREATE INDEX "shop_orders_created_idx" ON "shop_orders" USING btree ("created_at");--> statement-breakpoint
CREATE INDEX "shop_shipping_rates_zone_idx" ON "shop_shipping_rates" USING btree ("zone_id");--> statement-breakpoint
-- Zonas dos CTT (sem preços: o Museu preenche os escalões no backoffice, em Loja → Envios).
INSERT INTO "shop_shipping_zones" ("sort", "kind", "name_pt", "name_en", "rest") VALUES
  (1, 'continente', 'Portugal Continental', 'Mainland Portugal', false),
  (2, 'acores', 'Açores', 'Azores', false),
  (3, 'madeira', 'Madeira', 'Madeira', false),
  (4, 'internacional', 'Zona 1', 'Zone 1', false),
  (5, 'internacional', 'Zona 2', 'Zone 2', false),
  (6, 'internacional', 'Zona 3', 'Zone 3', false),
  (7, 'internacional', 'Zona 4', 'Zone 4', true);
