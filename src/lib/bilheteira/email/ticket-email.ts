import { getTranslations } from "next-intl/server";
import type { Order, OrderLine } from "@/lib/db/schema";
import { formatPrice } from "../catalog";
import { qrPng } from "../qr";
import { invoicingEnabled } from "../invoice.server";
import type { Mail } from "./send";

type TicketRow = { id: string; code: string; orderLineId: string };

const esc = (s: string) =>
  s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!);

/**
 * Email com os bilhetes (um QR por bilhete, imagens inline). HTML em tabelas
 * e estilos inline, para funcionar nos clientes de email.
 */
export async function ticketEmail(o: Order, lines: OrderLine[], tickets: TicketRow[], site: string): Promise<Mail> {
  const t = await getTranslations({ locale: o.locale, namespace: "BilheteiraEmail" });
  const lang = o.locale === "en" ? "en-GB" : "pt-PT";
  const date = new Intl.DateTimeFormat(lang, { weekday: "long", day: "numeric", month: "long", year: "numeric", timeZone: "UTC" }).format(
    new Date(`${o.visitDate}T00:00:00Z`),
  );
  const orderUrl = `${site}/${o.locale}/bilheteira/encomenda/${o.id}?t=${o.accessToken}`;
  const lineName = (id: string) => lines.find((l) => l.id === id)?.ticketName ?? "";

  const inline = await Promise.all(
    tickets.map(async (tk) => ({ filename: `bilhete-${tk.code}.png`, content: await qrPng(tk.code), contentId: `qr-${tk.code}` })),
  );

  const azul = "#25408F";
  const lima = "#DFDA57";
  const font = "font-family:Arial,Helvetica,sans-serif;";
  const row = (k: string, v: string) =>
    `<tr><td style="${font}padding:6px 0;color:#5d6475;font-size:14px;width:40%">${esc(k)}</td><td style="${font}padding:6px 0;font-size:15px;font-weight:bold;color:#161a24">${esc(v)}</td></tr>`;

  const ticketBlocks = tickets
    .map(
      (tk, i) => `
      <tr><td style="padding:14px 0;border-top:1px solid #e4e4e4">
        <table role="presentation" width="100%" cellpadding="0" cellspacing="0"><tr>
          <td width="150" valign="top"><img src="cid:qr-${tk.code}" width="140" height="140" alt="QR ${tk.code}" style="display:block;border:0"></td>
          <td valign="middle" style="${font}padding-left:16px">
            <div style="font-size:12px;letter-spacing:2px;text-transform:uppercase;color:#5d6475">${esc(t("ticket"))} ${i + 1}/${tickets.length}</div>
            <div style="font-size:17px;font-weight:bold;color:${azul};margin:4px 0">${esc(lineName(tk.orderLineId))}</div>
            <div style="font-family:Consolas,monospace;font-size:16px;letter-spacing:2px;color:#161a24">${tk.code}</div>
          </td>
        </tr></table>
      </td></tr>`,
    )
    .join("");

  const lineRows = lines
    .map(
      (l) =>
        `<tr><td style="${font}padding:4px 0;font-size:15px">${l.qty} × ${esc(l.ticketName)}</td><td align="right" style="${font}padding:4px 0;font-size:15px">${formatPrice(l.totalCents, o.locale)}</td></tr>`,
    )
    .join("");

  const html = `<!doctype html><html lang="${o.locale}"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width"><title>${esc(t("subject", { n: o.number }))}</title></head>
<body style="margin:0;padding:0;background:#f7f5f0">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#f7f5f0"><tr><td align="center" style="padding:24px 12px">
<table role="presentation" width="600" cellpadding="0" cellspacing="0" style="max-width:600px;width:100%;background:#ffffff">
  <tr><td style="background:${azul};padding:26px 30px">
    <img src="${site}/img/logo-branco.png" width="150" alt="Museu da Lourinhã" style="display:block;border:0">
  </td></tr>
  <tr><td style="height:6px;background:${lima};font-size:0;line-height:0">&nbsp;</td></tr>
  <tr><td style="${font}padding:30px 30px 10px">
    <div style="font-size:12px;letter-spacing:2px;text-transform:uppercase;color:#5d6475">${esc(t("eyebrow", { n: o.number }))}</div>
    <h1 style="${font}font-size:26px;line-height:1.2;color:${azul};margin:8px 0 12px">${esc(t("title"))}</h1>
    <p style="${font}font-size:16px;line-height:1.5;color:#161a24;margin:0">${esc(t("hello", { name: o.buyerName }))}</p>
  </td></tr>
  <tr><td style="padding:10px 30px">
    <table role="presentation" width="100%" cellpadding="0" cellspacing="0">
      ${row(t("visit"), o.productName)}
      ${row(t("date"), date.charAt(0).toUpperCase() + date.slice(1))}
      ${row(t("time"), o.sessionStart)}
      ${row(t("where"), "Rua João Luís de Moura 95, 2530-158 Lourinhã")}
    </table>
  </td></tr>
  <tr><td style="padding:10px 30px 0">
    <div style="${font}font-size:13px;letter-spacing:2px;text-transform:uppercase;color:${azul};font-weight:bold;padding-bottom:6px;border-bottom:2px solid #e4e4e4">${esc(t("tickets"))}</div>
    <p style="${font}font-size:14px;color:#5d6475;margin:10px 0 0">${esc(t("showQr"))}</p>
    <table role="presentation" width="100%" cellpadding="0" cellspacing="0">${ticketBlocks}</table>
  </td></tr>
  <tr><td style="padding:18px 30px">
    <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#f7f5f0;border-left:4px solid ${azul}"><tr><td style="padding:16px 18px">
      <table role="presentation" width="100%" cellpadding="0" cellspacing="0">${lineRows}
        <tr><td style="${font}padding-top:10px;border-top:2px solid #e4e4e4;font-size:14px;font-weight:bold;color:${azul};text-transform:uppercase;letter-spacing:1px">${esc(t("total"))}</td>
        <td align="right" style="${font}padding-top:10px;border-top:2px solid #e4e4e4;font-size:20px;font-weight:bold;color:${azul}">${formatPrice(o.totalCents, o.locale)}</td></tr>
      </table>
      ${o.totalCents > 0 ? `<p style="${font}font-size:13px;color:#5d6475;margin:10px 0 0">${esc(t(invoicingEnabled() ? "statementAuto" : "statement"))}</p>` : ""}
    </td></tr></table>
  </td></tr>
  <tr><td style="padding:0 30px 26px">
    <a href="${orderUrl}" style="${font}display:inline-block;background:${azul};color:#ffffff;text-decoration:none;font-weight:bold;font-size:14px;letter-spacing:1px;text-transform:uppercase;padding:14px 22px">${esc(t("viewOrder"))} →</a>
  </td></tr>
  <tr><td style="${font}background:#0f1733;color:#c9cfdc;font-size:13px;line-height:1.6;padding:22px 30px">
    ${esc(t("questions"))}<br>
    <a href="mailto:reservas@museulourinha.org" style="color:${lima}">reservas@museulourinha.org</a> · <a href="tel:+351261414003" style="color:${lima}">+351 261 414 003</a>
  </td></tr>
</table></td></tr></table></body></html>`;

  const text = [
    t("title"),
    "",
    t("hello", { name: o.buyerName }),
    "",
    `${t("visit")}: ${o.productName}`,
    `${t("date")}: ${date}`,
    `${t("time")}: ${o.sessionStart}`,
    `${t("where")}: Rua João Luís de Moura 95, 2530-158 Lourinhã`,
    "",
    `${t("tickets")}:`,
    ...tickets.map((tk) => `- ${lineName(tk.orderLineId)}: ${tk.code}`),
    "",
    `${t("total")}: ${formatPrice(o.totalCents, o.locale)}`,
    "",
    `${t("viewOrder")}: ${orderUrl}`,
    "",
    `${t("questions")} reservas@museulourinha.org · +351 261 414 003`,
  ].join("\n");

  return { to: o.buyerEmail, subject: t("subject", { n: o.number }), html, text, replyTo: "reservas@museulourinha.org", inline };
}
