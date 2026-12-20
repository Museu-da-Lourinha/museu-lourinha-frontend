ALTER TABLE "user" ADD COLUMN "permissions" text[] DEFAULT '{}' NOT NULL;--> statement-breakpoint
-- Contas de receção existentes: ficam com as mesmas áreas que tinham.
UPDATE "user" SET "permissions" = ARRAY['caixa.vender','caixa.sessao','caixa.vendas','caixa.sessoes','bilheteira.vendas','bilheteira.checkin','bilheteira.sessoes','bilheteira.encomendas','visitas','socios.lista','socios.quotas','loja.encomendas'] WHERE coalesce("role", 'user') = 'user';
