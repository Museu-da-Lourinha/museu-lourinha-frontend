CREATE TABLE "shop_settings" (
	"id" integer PRIMARY KEY DEFAULT 1 NOT NULL,
	"open" boolean DEFAULT false NOT NULL,
	"notice_pt" text,
	"notice_en" text,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
