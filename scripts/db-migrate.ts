/**
 * Aplica as migrações em ./drizzle à base de dados de DATABASE_URL.
 * Uso: npm run db:migrate (lê .env.local). No Vercel: correr com a DATABASE_URL de produção.
 */
import { drizzle } from "drizzle-orm/postgres-js";
import { migrate } from "drizzle-orm/postgres-js/migrator";
import postgres from "postgres";

const url = process.env.DATABASE_URL;
if (!url) throw new Error("DATABASE_URL não está definido");
const client = postgres(url, { max: 1 });

async function main() {
  await migrate(drizzle({ client }), { migrationsFolder: "./drizzle" });
  console.log("Migrações aplicadas.");
}

main()
  .catch((e) => {
    console.error(e);
    process.exitCode = 1;
  })
  .finally(() => client.end());
