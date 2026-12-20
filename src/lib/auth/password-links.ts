import { randomBytes } from "node:crypto";
import { sendMail } from "@/lib/bilheteira/email/send";
import { siteUrl } from "@/lib/bilheteira/site-url";
import { brandedEmail } from "@/lib/email-layout";
import { getAuth } from ".";

/**
 * Links para escolher a password do backoffice (página /backoffice/password/repor).
 * Usam o mesmo token de reposição do Better Auth ("reset-password:<token>" na tabela
 * verification), por isso a página e o resetPassword são os mesmos para os três casos:
 *
 * - "forgot": a própria pessoa pediu em "Esqueci-me da password" (válido 1 hora);
 * - "admin":  um administrador enviou o link a partir de Utilizadores (24 horas);
 * - "invite": conta nova, sem password inicial (72 horas).
 */
export type PasswordLinkKind = "forgot" | "admin" | "invite";

export const LINK_HOURS: Record<PasswordLinkKind, number> = { forgot: 1, admin: 24, invite: 72 };

/** Cria um token de reposição para a conta (o mesmo formato que o Better Auth gera). */
export async function createPasswordToken(userId: string, hours: number): Promise<string> {
  const ctx = await getAuth().$context;
  const token = randomBytes(18).toString("base64url");
  await ctx.internalAdapter.createVerificationValue({
    identifier: `reset-password:${token}`,
    value: userId,
    expiresAt: new Date(Date.now() + hours * 60 * 60 * 1000),
  });
  return token;
}

const hoursText = (h: number) => (h === 1 ? "1 hora" : `${h} horas`);

/** Email com o link para escolher a password. */
export async function sendPasswordLinkEmail(
  person: { name: string; email: string },
  token: string,
  kind: PasswordLinkKind,
) {
  const href = `${siteUrl()}/backoffice/password/repor?token=${encodeURIComponent(token)}`;
  const valid = `O link é válido durante ${hoursText(LINK_HOURS[kind])} e só pode ser usado uma vez.`;
  const copy = {
    forgot: {
      subject: "Repor a password · Backoffice do Museu da Lourinhã",
      heading: "Repor a password",
      intro: "Recebemos um pedido para repor a password da sua conta no backoffice do Museu da Lourinhã.",
      after: [valid, "Se não foi a pessoa que pediu, ignore este email: a password atual continua a funcionar."],
    },
    admin: {
      subject: "Escolher nova password · Backoffice do Museu da Lourinhã",
      heading: "Escolher nova password",
      intro: "Um administrador do backoffice do Museu da Lourinhã enviou-lhe este link para escolher uma nova password.",
      after: [valid, "Até lá, a password atual continua a funcionar."],
    },
    invite: {
      subject: "A sua conta no backoffice do Museu da Lourinhã",
      heading: "Bem-vindo ao backoffice",
      intro: `Foi criada uma conta para si no backoffice do Museu da Lourinhã, com o email ${person.email}. Para começar, escolha a sua password.`,
      after: [valid, `Depois, entre sempre em ${siteUrl()}/backoffice.`, "Se o link expirar, use \"Esqueci-me da password\" na página de entrada."],
    },
  }[kind];
  const { html, text } = brandedEmail({
    locale: "pt",
    title: copy.subject,
    heading: copy.heading,
    paragraphs: [`Olá, ${person.name}.`, copy.intro],
    button: { label: "Escolher password", href },
    after: copy.after,
  });
  await sendMail({ to: person.email, subject: copy.subject, html, text });
}
