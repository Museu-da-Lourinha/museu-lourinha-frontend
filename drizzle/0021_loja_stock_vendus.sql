ALTER TABLE "shop_products" ADD COLUMN "vendus_product_id" bigint;--> statement-breakpoint
ALTER TABLE "shop_products" ADD COLUMN "vendus_stock" integer;--> statement-breakpoint
ALTER TABLE "shop_products" ADD COLUMN "vendus_synced_at" timestamp with time zone;--> statement-breakpoint
ALTER TABLE "shop_products" ADD COLUMN "vendus_error" text;--> statement-breakpoint
ALTER TABLE "shop_settings" ADD COLUMN "stock_synced_at" timestamp with time zone;--> statement-breakpoint
ALTER TABLE "shop_variants" ADD COLUMN "vendus_product_id" bigint;--> statement-breakpoint
ALTER TABLE "shop_variants" ADD COLUMN "vendus_stock" integer;--> statement-breakpoint
ALTER TABLE "shop_variants" ADD COLUMN "vendus_synced_at" timestamp with time zone;--> statement-breakpoint
ALTER TABLE "shop_variants" ADD COLUMN "vendus_error" text;