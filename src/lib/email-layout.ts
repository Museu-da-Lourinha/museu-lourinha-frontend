import { siteUrl } from "@/lib/bilheteira/site-url";

/**
 * Moldura dos emails do Museu (cabeçalho azul com o logótipo, faixa lima, rodapé
 * com contactos). O conteúdo vem em parágrafos de texto simples (escapados aqui).
 */
export const escHtml = (s: string) =>
  s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!);

const AZUL = "#25408F";
const LIMA = "#DFDA57";
const FONT = "font-family:Arial,Helvetica,sans-serif;";

export function brandedEmail({
  locale,
  title,
  heading,
  paragraphs,
  button,
  after,
  contact = "geral@museulourinha.org",
}: {
  locale: string;
  title: string;
  heading?: string;
  /** Texto simples; "\n" vira quebra de linha. */
  paragraphs: string[];
  button?: { label: string; href: string };
  /** Parágrafos depois do botão. */
  after?: string[];
  contact?: string;
}) {
  const p = (t: string) => `<p style="${FONT}font-size:16px;line-height:1.55;color:#161a24;margin:0 0 16px">${escHtml(t).replace(/\n/g, "<br>")}</p>`;
  const html = `<!doctype html><html lang="${locale === "en" ? "en" : "pt"}"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width"><title>${escHtml(title)}</title></head>
<body style="margin:0;padding:0;background:#f7f5f0">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#f7f5f0"><tr><td align="center" style="padding:24px 12px">
<table role="presentation" width="600" cellpadding="0" cellspacing="0" style="max-width:600px;width:100%;background:#ffffff">
  <tr><td style="background:${AZUL};padding:26px 30px">
    <img src="${siteUrl()}/img/logo-branco.png" width="150" alt="Museu da Lourinhã" style="display:block;border:0">
  </td></tr>
  <tr><td style="height:6px;background:${LIMA};font-size:0;line-height:0">&nbsp;</td></tr>
  <tr><td style="padding:30px 30px 6px">
    ${heading ? `<h1 style="${FONT}font-size:24px;line-height:1.25;color:${AZUL};margin:0 0 16px">${escHtml(heading)}</h1>` : ""}
    ${paragraphs.map(p).join("")}
  </td></tr>
  ${
    button
      ? `<tr><td style="padding:4px 30px 18px"><a href="${escHtml(button.href)}" style="${FONT}display:inline-block;background:${AZUL};color:#ffffff;text-decoration:none;font-weight:bold;font-size:14px;letter-spacing:1px;text-transform:uppercase;padding:14px 22px">${escHtml(button.label)} →</a></td></tr>`
      : ""
  }
  ${after?.length ? `<tr><td style="padding:4px 30px 10px">${after.map(p).join("")}</td></tr>` : ""}
  <tr><td style="${FONT}background:#0f1733;color:#c9cfdc;font-size:13px;line-height:1.6;padding:22px 30px">
    ${locale === "en" ? "Questions?" : "Dúvidas?"}<br>
    <a href="mailto:${contact}" style="color:${LIMA}">${contact}</a> · <a href="tel:+351261414003" style="color:${LIMA}">+351 261 414 003</a>
  </td></tr>
</table></td></tr></table></body></html>`;
  const text = [heading, ...paragraphs, button ? `${button.label}: ${button.href}` : "", ...(after ?? []), `${locale === "en" ? "Questions?" : "Dúvidas?"} ${contact} · +351 261 414 003`]
    .filter(Boolean)
    .join("\n\n");
  return { html, text };
}
