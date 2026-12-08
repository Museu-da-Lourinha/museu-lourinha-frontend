CREATE TYPE "public"."member_quota_status" AS ENUM('paga', 'anulada');--> statement-breakpoint
CREATE TYPE "public"."member_status" AS ENUM('pendente', 'ativo', 'inativo');--> statement-breakpoint
CREATE TYPE "public"."member_tier" AS ENUM('individual', 'jovem', 'familia', 'mecenas');--> statement-breakpoint
CREATE TABLE "member_login_tokens" (
	"token_hash" text PRIMARY KEY NOT NULL,
	"member_id" uuid NOT NULL,
	"expires_at" timestamp with time zone NOT NULL,
	"used_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "member_payments" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"number" bigint GENERATED ALWAYS AS IDENTITY (sequence name "member_payments_number_seq" INCREMENT BY 1 MINVALUE 1 MAXVALUE 9223372036854775807 START WITH 900000001 CACHE 1),
	"member_id" uuid NOT NULL,
	"year" integer NOT NULL,
	"amount_cents" integer NOT NULL,
	"status" "order_status" DEFAULT 'pending' NOT NULL,
	"payment_url" text,
	"payment_method" text,
	"paid_at" timestamp with time zone,
	"expires_at" timestamp with time zone NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "member_payments_number_unique" UNIQUE("number")
);
--> statement-breakpoint
CREATE TABLE "member_quotas" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"member_id" uuid NOT NULL,
	"year" integer NOT NULL,
	"amount_cents" integer NOT NULL,
	"status" "member_quota_status" DEFAULT 'paga' NOT NULL,
	"method" text NOT NULL,
	"paid_on" date NOT NULL,
	"payment_id" uuid,
	"recorded_by" text,
	"note" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "members" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"number" integer,
	"status" "member_status" DEFAULT 'pendente' NOT NULL,
	"tier" "member_tier" NOT NULL,
	"name" text NOT NULL,
	"email" text,
	"phone" text,
	"nif" text,
	"address" text,
	"postal_code" text,
	"city" text,
	"birth_date" date,
	"family" jsonb,
	"notes" text,
	"source" text DEFAULT 'backoffice' NOT NULL,
	"locale" text DEFAULT 'pt' NOT NULL,
	"joined_on" date,
	"consent_at" timestamp with time zone,
	"last_login_at" timestamp with time zone,
	"last_reminder_at" timestamp with time zone,
	"client_ip" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "members_number_unique" UNIQUE("number")
);
--> statement-breakpoint
ALTER TABLE "member_login_tokens" ADD CONSTRAINT "member_login_tokens_member_id_members_id_fk" FOREIGN KEY ("member_id") REFERENCES "public"."members"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "member_payments" ADD CONSTRAINT "member_payments_member_id_members_id_fk" FOREIGN KEY ("member_id") REFERENCES "public"."members"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "member_quotas" ADD CONSTRAINT "member_quotas_member_id_members_id_fk" FOREIGN KEY ("member_id") REFERENCES "public"."members"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "member_payments_member_idx" ON "member_payments" USING btree ("member_id","created_at");--> statement-breakpoint
CREATE UNIQUE INDEX "member_quotas_member_year_uq" ON "member_quotas" USING btree ("member_id","year");--> statement-breakpoint
CREATE INDEX "member_quotas_year_idx" ON "member_quotas" USING btree ("year","status");--> statement-breakpoint
CREATE UNIQUE INDEX "members_email_uq" ON "members" USING btree (lower("email")) WHERE "members"."email" is not null;--> statement-breakpoint
CREATE INDEX "members_status_idx" ON "members" USING btree ("status");