import { betterAuth } from "better-auth";
import { drizzleAdapter } from "better-auth/adapters/drizzle";
import { nextCookies } from "better-auth/next-js";
import { admin } from "better-auth/plugins";
import { eq } from "drizzle-orm";
import { getDb } from "@/lib/db";
import { account, session, user, verification } from "@/lib/db/auth-schema";
import { sendMail } from "@/lib/bilheteira/email/send";
import { brandedEmail } from "@/lib/email-layout";
import { siteUrl } from "@/lib/bilheteira/site-url";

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
    emailAndPassword: {
      enabled: true,
      disableSignUp: !allowSignUp,
      minPasswordLength: 10,
      // "Esqueci-me da password": link por email, válido 1 hora, que termina as sessões abertas.
      resetPasswordTokenExpiresIn: 60 * 60,
      revokeSessionsOnPasswordReset: true,
      sendResetPassword: async ({ user: u, token }) => {
        if ((u as { banned?: boolean | null }).banned) return; // conta bloqueada: não envia nada
        const href = `${siteUrl()}/backoffice/password/repor?token=${encodeURIComponent(token)}`;
        const { html, text } = brandedEmail({
          locale: "pt",
          title: "Repor a password do backoffice",
          heading: "Repor a password",
          paragraphs: [`Olá, ${u.name}.`, "Recebemos um pedido para repor a password da sua conta no backoffice do Museu da Lourinhã."],
          button: { label: "Escolher nova password", href },
          after: ["O link é válido durante 1 hora e só pode ser usado uma vez.", "Se não foi a pessoa que pediu, ignore este email: a password atual continua a funcionar."],
        });
        await sendMail({ to: u.email, subject: "Repor a password · Backoffice do Museu da Lourinhã", html, text });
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
    plugins: [admin({ defaultRole: "user", adminRoles: ["admin"] }), nextCookies()],
  });
}

type Auth = ReturnType<typeof createAuth>;
const g = globalThis as unknown as { backofficeAuth?: Auth };

/** Instância partilhada (criada no primeiro uso: o build não precisa de base de dados). */
export function getAuth(): Auth {
  return (g.backofficeAuth ??= createAuth());
}
