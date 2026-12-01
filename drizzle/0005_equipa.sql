CREATE TABLE "team_members" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"active" boolean DEFAULT true NOT NULL,
	"sort" integer DEFAULT 0 NOT NULL,
	"name_pt" text NOT NULL,
	"name_en" text,
	"role_pt" text NOT NULL,
	"role_en" text,
	"aff_pt" text,
	"aff_en" text,
	"bio_pt" text,
	"bio_en" text,
	"photo" text,
	"photo_position" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
