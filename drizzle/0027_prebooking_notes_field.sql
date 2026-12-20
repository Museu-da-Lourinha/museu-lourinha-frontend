ALTER TABLE "school_prebookings" ADD COLUMN "notes" text;--> statement-breakpoint
UPDATE "school_prebookings" p SET "notes" = n.txt FROM (SELECT "prebooking_id", string_agg("body", E'\n\n' ORDER BY "created_at") AS txt FROM "prebooking_notes" GROUP BY "prebooking_id") n WHERE n."prebooking_id" = p."id";--> statement-breakpoint
UPDATE "school_visits" v SET "notes" = concat_ws(E'\n\n', nullif(v."notes", ''), p."notes") FROM "school_prebookings" p WHERE p."visit_id" = v."id" AND p."notes" IS NOT NULL;--> statement-breakpoint
DROP TABLE "prebooking_notes" CASCADE;
