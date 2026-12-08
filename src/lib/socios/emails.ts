import { getTranslations } from "next-intl/server";
import type { Member } from "@/lib/db/schema";
import { sendMail, sendMailBatch, type Mail } from "@/lib/bilheteira/email/send";
import { formatPrice } from "@/lib/bilheteira/catalog";
import { brandedEmail } from "@/lib/email-layout";
import { createLoginLink } from "./session";

/** Emails dos sócios. Textos em messages/*.json (SociosEmail). */

const loc = (m: Pick<Member, "locale">) => (m.locale === "en" ? "en" : "pt");

/** Link de acesso à área de sócio. */
export async function sendLoginEmail(m: Member) {
  if (!m.email) return;
  const locale = loc(m);
  const t = await getTranslations({ locale, namespace: "SociosEmail.login" });
  const link = await createLoginLink(m, 60);
  const { html, text } = brandedEmail({
    locale,
    title: t("subject"),
    heading: t("heading"),
    paragraphs: [t("hello", { name: m.name }), t("text")],
    button: { label: t("cta"), href: link },
    after: [t("ignore")],
  });
  await sendMail({ to: m.email, subject: t("subject"), html, text });
}

/** Quota paga online (e boas-vindas, se a inscrição ficou concluída com este pagamento). */
export async function sendQuotaPaidEmail(m: Member, year: number, amountCents: number, welcome: boolean) {
  if (!m.email) return;
  const locale = loc(m);
  const t = await getTranslations({ locale, namespace: "SociosEmail.paid" });
  const link = await createLoginLink(m, 7 * 24 * 60);
  const paragraphs = welcome
    ? [t("welcomeText", { number: String(m.number ?? "") }), t("text", { year, amount: formatPrice(amountCents, locale) }), t("area")]
    : [t("text", { year, amount: formatPrice(amountCents, locale) }), t("area")];
  const subject = welcome ? t("welcomeSubject") : t("subject", { year });
  const { html, text } = brandedEmail({
    locale,
    title: subject,
    heading: t("heading", { name: m.name.split(" ")[0] }),
    paragraphs,
    button: { label: t("cta"), href: link },
  });
  await sendMail({ to: m.email, subject, html, text });
}

/** Substitui {nome}, {ano} e {valor} no texto do lembrete. */
export const fillReminder = (s: string, m: Pick<Member, "name">, year: number, amount: string) =>
  s.replaceAll("{nome}", m.name).replaceAll("{ano}", String(year)).replaceAll("{valor}", amount);

/** Lembretes de quota (texto escrito no backoffice; cada sócio recebe o seu link para pagar). */
export async function sendReminderEmails(list: { member: Member; amountCents: number }[], year: number, subject: string, body: string) {
  const mails: Mail[] = [];
  for (const { member: m, amountCents } of list) {
    if (!m.email) continue;
    const amount = formatPrice(amountCents, "pt");
    const link = await createLoginLink(m, 30 * 24 * 60, "pagar");
    const s = fillReminder(subject, m, year, amount);
    const { html, text } = brandedEmail({
      locale: "pt",
      title: s,
      paragraphs: fillReminder(body, m, year, amount).split(/\n{2,}/).map((p) => p.trim()).filter(Boolean),
      button: { label: "Pagar quota online", href: link },
    });
    mails.push({ to: m.email, subject: s, html, text, replyTo: "geral@museulourinha.org" });
  }
  return sendMailBatch(mails);
}
