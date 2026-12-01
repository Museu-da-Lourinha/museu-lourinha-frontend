CREATE TABLE "publications" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"active" boolean DEFAULT true NOT NULL,
	"kind" text DEFAULT 'article' NOT NULL,
	"year" integer NOT NULL,
	"sort" integer DEFAULT 0 NOT NULL,
	"citation" text NOT NULL,
	"url" text,
	"cover" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "research_projects" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"active" boolean DEFAULT true NOT NULL,
	"status" text DEFAULT 'ongoing' NOT NULL,
	"sort" integer DEFAULT 0 NOT NULL,
	"title_pt" text NOT NULL,
	"title_en" text,
	"funding_pt" text,
	"funding_en" text,
	"desc_pt" text,
	"desc_en" text,
	"researchers_pt" text,
	"researchers_en" text,
	"institutions_pt" text,
	"institutions_en" text,
	"period_pt" text,
	"period_en" text,
	"amount_pt" text,
	"amount_en" text,
	"footnote_pt" text,
	"footnote_en" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
