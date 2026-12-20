import { randomBytes } from "node:crypto";
import { and, eq, gt } from "drizzle-orm";
import { getTranslations } from "next-intl/server";
import { getDb } from "@/lib/db";
import { schoolPrebookings, type SchoolPrebooking } from "@/lib/db/schema";
import { lisbonToday } from "@/lib/bilheteira/availability";
import { sendMail } from "@/lib/bilheteira/email/send";
import { siteUrl } from "@/lib/bilheteira/site-url";
import { ACTIVITIES } from "@/lib/school-visits";

/**
 * Pré-reservas de visitas escolares. A equipa regista-as no backoffice; a escola
 * recebe um email com um link para o formulário da página Visitar
 * (/<locale>/visitar?pre=<token>), que abre já com estes dados preenchidos.
 */

export const newPrebookingToken = () => randomBytes(18).toString("base64url");

export const prebookingLink = (pb: Pick<SchoolPrebooking, "locale" | "token">) =>
  `${siteUrl()}/${pb.locale === "en" ? "en" : "pt"}/visitar?pre=${pb.token}#form-visitas-escolares`;

/** Dados para preencher o formulário público. Só para pré-reservas por preencher e com data futura. */
export type PrebookingPrefill = {
  date: string;
  students: number;
  activity: number | null;
  schoolName: string | null;
  email: string;
  mobile: string;
};

export async function prebookingPrefill(token: string): Promise<PrebookingPrefill | null> {
  if (!/^[A-Za-z0-9_-]{16,64}$/.test(token)) return null;
  const [pb] = await getDb()
    .select()
    .from(schoolPrebookings)
    .where(
      and(
        eq(schoolPrebookings.token, token),
        eq(schoolPrebookings.status, "enviada"),
        eq(schoolPrebookings.kind, "escola"),
        gt(schoolPrebookings.visitDate, lisbonToday().date),
      ),
    );
  if (!pb) return null;
  const i = pb.activity ? ACTIVITIES.indexOf(pb.activity) : -1;
  return { date: pb.visitDate, students: pb.students, activity: i >= 0 ? i : null, schoolName: pb.schoolName, email: pb.email, mobile: pb.phone };
}

const esc = (s: string) =>
  s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!);

/** Email à escola com o link para o formulário (mesmo aspeto do email dos bilhetes). */
export async function sendPrebookingEmail(pb: SchoolPrebooking) {
  const locale = pb.locale === "en" ? "en" : "pt";
  const t = await getTranslations({ locale, namespace: "SchoolPrebookingEmail" });
  const tf = await getTranslations({ locale, namespace: "VisitarPage.school.form" });
  const site = siteUrl();
  const link = prebookingLink(pb);
  const lang = locale === "en" ? "en-GB" : "pt-PT";
  const d = new Intl.DateTimeFormat(lang, { weekday: "long", day: "numeric", month: "long", year: "numeric", timeZone: "UTC" }).format(
    new Date(`${pb.visitDate}T00:00:00Z`),
  );
  const date = d.charAt(0).toUpperCase() + d.slice(1);
  // A atividade está guardada em PT; no email em inglês usa-se a tradução da mesma posição da lista.
  const i = pb.activity ? ACTIVITIES.indexOf(pb.activity) : -1;
  const activity = i >= 0 ? (tf.raw("activities") as string[])[i] ?? pb.activity! : (pb.activity ?? "");

  const rows: [string, string][] = [
    ...(pb.schoolName ? [[tf("fields.schoolName"), pb.schoolName] as [string, string]] : []),
    [t("date"), date],
    [t("activity"), activity],
    [t("students"), String(pb.students)],
    [t("phone"), pb.phone],
  ];

  const azul = "#25408F";
  const lima = "#DFDA57";
  const font = "font-family:Arial,Helvetica,sans-serif;";
  const row = ([k, v]: [string, string]) =>
    `<tr><td style="${font}padding:6px 0;color:#5d6475;font-size:14px;width:40%">${esc(k)}</td><td style="${font}padding:6px 0;font-size:15px;font-weight:bold;color:#161a24">${esc(v)}</td></tr>`;

  const html = `<!doctype html><html lang="${locale}"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width"><title>${esc(t("subject"))}</title></head>
<body style="margin:0;padding:0;background:#f7f5f0">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#f7f5f0"><tr><td align="center" style="padding:24px 12px">
<table role="presentation" width="600" cellpadding="0" cellspacing="0" style="max-width:600px;width:100%;background:#ffffff">
  <tr><td style="background:${azul};padding:26px 30px">
    <img src="${site}/img/logo-branco.png" width="150" alt="Museu da Lourinhã" style="display:block;border:0">
  </td></tr>
  <tr><td style="height:6px;background:${lima};font-size:0;line-height:0">&nbsp;</td></tr>
  <tr><td style="${font}padding:30px 30px 10px">
    <div style="font-size:12px;letter-spacing:2px;text-transform:uppercase;color:#5d6475">${esc(t("eyebrow"))}</div>
    <h1 style="${font}font-size:26px;line-height:1.2;color:${azul};margin:8px 0 12px">${esc(t("title"))}</h1>
    <p style="${font}font-size:16px;line-height:1.5;color:#161a24;margin:0 0 10px">${esc(t("hello"))}</p>
    <p style="${font}font-size:16px;line-height:1.5;color:#161a24;margin:0">${esc(t("intro"))}</p>
  </td></tr>
  <tr><td style="padding:10px 30px">
    <table role="presentation" width="100%" cellpadding="0" cellspacing="0">${rows.map(row).join("")}</table>
  </td></tr>
  <tr><td style="padding:14px 30px 8px">
    <a href="${esc(link)}" style="${font}display:inline-block;background:${azul};color:#ffffff;text-decoration:none;font-weight:bold;font-size:14px;letter-spacing:1px;text-transform:uppercase;padding:14px 22px">${esc(t("cta"))} →</a>
  </td></tr>
  <tr><td style="${font}padding:8px 30px 26px;font-size:14px;line-height:1.5;color:#5d6475">${esc(t("after"))}</td></tr>
  <tr><td style="${font}background:#0f1733;color:#c9cfdc;font-size:13px;line-height:1.6;padding:22px 30px">
    ${esc(t("questions"))}<br>
    <a href="mailto:visitasml@museulourinha.org" style="color:${lima}">visitasml@museulourinha.org</a> · <a href="tel:+351261414003" style="color:${lima}">+351 261 414 003</a>
  </td></tr>
</table></td></tr></table></body></html>`;

  const text = [
    t("title"),
    "",
    t("hello"),
    "",
    t("intro"),
    "",
    ...rows.map(([k, v]) => `${k}: ${v}`),
    "",
    `${t("cta")}: ${link}`,
    "",
    t("after"),
    "",
    `${t("questions")} visitasml@museulourinha.org · +351 261 414 003`,
  ].join("\n");

  const replyTo = process.env.SCHOOL_VISITS_EMAIL || "visitasml@museulourinha.org";
  await sendMail({ to: pb.email, subject: t("subject"), html, text, replyTo });
}
