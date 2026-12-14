/**
 * Corre no build do Vercel (ver "build" no package.json).
 *
 * Nas pré-visualizações (ex.: experimento) a integração Neon dá a cada deploy uma cópia
 * própria da base de dados. Aqui aplicam-se as migrações a essa cópia, para não ficar
 * desatualizada (erro 500) sempre que há uma migração nova.
 *
 * Nunca mexe na base de dados do Museu: em produção e em local não faz nada, e numa
 * pré-visualização recusa-se se a ligação apontar para a base principal.
 */
import { drizzle } from "drizzle-orm/postgres-js";
import { migrate } from "drizzle-orm/postgres-js/migrator";
import postgres from "postgres";

/** Endpoint Neon da base de dados principal do Museu (ramo main). */
const MAIN_ENDPOINT = "ep-gentle-haze";

async function main() {
  if (process.env.VERCEL_ENV !== "preview") {
    console.log("[preview-migrate] Não é uma pré-visualização: nada a fazer.");
    return;
  }
  const url = process.env.DATABASE_URL_UNPOOLED || process.env.DATABASE_URL;
  if (!url) {
    console.warn("[preview-migrate] Sem DATABASE_URL: migrações não aplicadas.");
    return;
  }
  const endpoint = new URL(url).hostname.split(".")[0].replace(/-pooler$/, "");
  if (endpoint.startsWith(MAIN_ENDPOINT)) {
    console.warn(`[preview-migrate] A ligação aponta para a base principal (${endpoint}): migrações NÃO aplicadas.`);
    return;
  }
  const client = postgres(url, { max: 1, onnotice: () => {} });
  try {
    await migrate(drizzle({ client }), { migrationsFolder: "./drizzle" });
    console.log(`[preview-migrate] Migrações aplicadas em ${endpoint}.`);
  } finally {
    await client.end();
  }
}

main().catch((e) => {
  console.error("[preview-migrate] Falhou:", e);
  process.exit(1);
});
