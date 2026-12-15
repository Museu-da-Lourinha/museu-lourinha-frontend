ALTER TABLE "shop_products" ADD COLUMN "vendus_sync" jsonb;--> statement-breakpoint
ALTER TABLE "shop_settings" ADD COLUMN "vendus_problems" jsonb;--> statement-breakpoint
ALTER TABLE "shop_variants" ADD COLUMN "vendus_sync" jsonb;--> statement-breakpoint
ALTER TABLE "ticket_types" ADD COLUMN "vendus_product_id" bigint;--> statement-breakpoint
ALTER TABLE "ticket_types" ADD COLUMN "vendus_sync" jsonb;--> statement-breakpoint
ALTER TABLE "ticket_types" ADD COLUMN "vendus_error" text;