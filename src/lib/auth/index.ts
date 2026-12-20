import { betterAuth } from "better-auth";
import { drizzleAdapter } from "better-auth/adapters/drizzle";
import { nextCookies } from "better-auth/next-js";
import { admin } from "better-auth/plugins";
import { adminAc, userAc } from "better-auth/plugins/admin/access";
import { eq } from "drizzle-orm";
import { getDb } from "@/lib/db";
import { account, session, user, verification } from "@/lib/db/auth-schema";
import { sendPasswordLinkEmail } from "./password-links";

/**
 * Autenticação do backoffice (Better Auth, email + password).
 *
 * - Não há registo público: as contas são criadas por um administrador
 *   (backoffice → Utilizadores) ou, a primeira, com `npm run backoffice:admin`.
 * - Papéis (plugin admin): "user" = receção (check-in, encomendas, fatura);
 *   "admin" = administração (tudo); "developer" = desenvolvimento (o mesmo que a
 *   administração, mais o "Ver como"). Ver src/lib/auth/session.ts.
 *
 * Variáveis: BETTER_AUTH_SECRET (≥ 32 caracteres aleatórios) e BETTER_AUTH_URL (URL do site).
 */
export function createAuth({ allowSignUp = false } = {}) {
  return betterAuth({
    appName: "Museu da Lourinhã · Backoffice",
    database: drizzleAdapter(getDb(), { provider: "pg", schema: { user, session, account, verification } }),
    emailAndPassword: {
      enabled: true,
      disableSignUp: !allowSignUp,
      minPasswordLength: 10,
      // "Esqueci-me da password": link por email, válido 1 hora, que termina as sessões abertas.
      resetPasswordTokenExpiresIn: 60 * 60,
      revokeSessionsOnPasswordReset: true,
      sendResetPassword: async ({ user: u, token }) => {
        if ((u as { banned?: boolean | null }).banned) return; // conta bloqueada: não envia nada
        await sendPasswordLinkEmail(u, token, "forgot");
      },
      // A password foi escolhida pela própria pessoa: deixa de ser obrigatório trocá-la.
      onPasswordReset: async ({ user: u }) => {
        await getDb().update(user).set({ mustChangePassword: false }).where(eq(user.id, u.id));
      },
    },
    session: { expiresIn: 60 * 60 * 12, updateAge: 60 * 60 },
    advanced: { cookiePrefix: "ml-backoffice" },
    // Password dada por um administrador: obriga a escolher uma nova no próximo login.
    user: { additionalFields: { mustChangePassword: { type: "boolean", required: false, defaultValue: false, input: false } } },
    plugins: [
      admin({
        defaultRole: "user",
        adminRoles: ["admin", "developer"],
        roles: { user: userAc, admin: adminAc, developer: adminAc },
      }),
      nextCookies(),
    ],
  });
}

type Auth = ReturnType<typeof createAuth>;
const g = globalThis as unknown as { backofficeAuth?: Auth };

/** Instância partilhada (criada no primeiro uso: o build não precisa de base de dados). */
export function getAuth(): Auth {
  return (g.backofficeAuth ??= createAuth());
}
