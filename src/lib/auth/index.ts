import { betterAuth } from "better-auth";
import { drizzleAdapter } from "better-auth/adapters/drizzle";
import { nextCookies } from "better-auth/next-js";
import { admin } from "better-auth/plugins";
import { getDb } from "@/lib/db";
import { account, session, user, verification } from "@/lib/db/auth-schema";

/**
 * Autenticação do backoffice (Better Auth, email + password).
 *
 * - Não há registo público: as contas são criadas por um administrador
 *   (backoffice → Utilizadores) ou, a primeira, com `npm run backoffice:admin`.
 * - Papéis (plugin admin): "admin" = administração (tudo); "user" = receção
 *   (check-in, encomendas, fatura).
 *
 * Variáveis: BETTER_AUTH_SECRET (≥ 32 caracteres aleatórios) e BETTER_AUTH_URL (URL do site).
 */
export function createAuth({ allowSignUp = false } = {}) {
  return betterAuth({
    appName: "Museu da Lourinhã · Backoffice",
    database: drizzleAdapter(getDb(), { provider: "pg", schema: { user, session, account, verification } }),
    emailAndPassword: { enabled: true, disableSignUp: !allowSignUp, minPasswordLength: 10 },
    session: { expiresIn: 60 * 60 * 12, updateAge: 60 * 60 },
    advanced: { cookiePrefix: "ml-backoffice" },
    // Password dada por um administrador: obriga a escolher uma nova no próximo login.
    user: { additionalFields: { mustChangePassword: { type: "boolean", required: false, defaultValue: false, input: false } } },
    plugins: [admin({ defaultRole: "user", adminRoles: ["admin"] }), nextCookies()],
  });
}

type Auth = ReturnType<typeof createAuth>;
const g = globalThis as unknown as { backofficeAuth?: Auth };

/** Instância partilhada (criada no primeiro uso: o build não precisa de base de dados). */
export function getAuth(): Auth {
  return (g.backofficeAuth ??= createAuth());
}
