CREATE TABLE "site_highlights" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"enabled" boolean DEFAULT false NOT NULL,
	"starts_on" date,
	"ends_on" date,
	"eyebrow_pt" text,
	"eyebrow_en" text,
	"title_pt" text NOT NULL,
	"title_en" text,
	"text_pt" text,
	"text_en" text,
	"image" text,
	"cta_text_pt" text,
	"cta_text_en" text,
	"cta_link" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
