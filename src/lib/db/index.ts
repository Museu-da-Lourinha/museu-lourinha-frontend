import { drizzle, type PostgresJsDatabase } from "drizzle-orm/postgres-js";
import postgres from "postgres";
import * as schema from "./schema";

/**
 * Ligação à base de dados (postgres.js), só no servidor. Funciona com o Neon
 * (DATABASE_URL do Vercel Marketplace, com pooler) e com um Postgres local.
 * Criada no primeiro uso (o build não precisa de base de dados) e reaproveitada
 * entre pedidos e entre hot reloads em dev.
 */
type Db = PostgresJsDatabase<typeof schema>;
const g = globalThis as unknown as { bilheteiraDb?: Db };

export function getDb(): Db {
  if (g.bilheteiraDb) return g.bilheteiraDb;
  const url = process.env.DATABASE_URL;
  if (!url) throw new Error("DATABASE_URL não está definido");
  // prepare: false — o pooler do Neon (PgBouncer, modo transaction) não suporta prepared statements.
  const client = postgres(url, { max: 5, prepare: false });
  return (g.bilheteiraDb = drizzle({ client, schema }));
}

export { schema };
