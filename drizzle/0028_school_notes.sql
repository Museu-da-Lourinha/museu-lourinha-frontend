CREATE TABLE "school_notes" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"prebooking_id" uuid,
	"visit_id" uuid,
	"body" text NOT NULL,
	"author_id" text,
	"author_name" text NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "school_notes" ADD CONSTRAINT "school_notes_prebooking_id_school_prebookings_id_fk" FOREIGN KEY ("prebooking_id") REFERENCES "public"."school_prebookings"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "school_notes" ADD CONSTRAINT "school_notes_visit_id_school_visits_id_fk" FOREIGN KEY ("visit_id") REFERENCES "public"."school_visits"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "school_notes_prebooking_idx" ON "school_notes" USING btree ("prebooking_id","created_at");--> statement-breakpoint
CREATE INDEX "school_notes_visit_idx" ON "school_notes" USING btree ("visit_id","created_at");--> statement-breakpoint
INSERT INTO "school_notes" ("prebooking_id", "visit_id", "body", "author_name", "created_at")
SELECT p."id", p."visit_id", p."notes", coalesce((SELECT u."name" FROM "user" u WHERE u."email" = p."created_by" LIMIT 1), p."created_by", 'Equipa'), p."created_at"
FROM "school_prebookings" p WHERE coalesce(p."notes", '') <> '';--> statement-breakpoint
INSERT INTO "school_notes" ("prebooking_id", "visit_id", "body", "author_name", "created_at")
SELECT (SELECT p."id" FROM "school_prebookings" p WHERE p."visit_id" = v."id" LIMIT 1), v."id", v."notes", 'Equipa', v."created_at"
FROM "school_visits" v
WHERE coalesce(v."notes", '') <> ''
  AND NOT EXISTS (SELECT 1 FROM "school_prebookings" p WHERE p."visit_id" = v."id" AND p."notes" = v."notes");--> statement-breakpoint
ALTER TABLE "school_prebookings" DROP COLUMN "notes";--> statement-breakpoint
ALTER TABLE "school_visits" DROP COLUMN "notes";