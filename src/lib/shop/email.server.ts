import { asc, eq } from "drizzle-orm";
import { getTranslations } from "next-intl/server";
import { getDb } from "@/lib/db";
import { shopOrderLines, shopOrders, type ShopOrder, type ShopOrderLine } from "@/lib/db/schema";
import { sendMail, type Mail } from "@/lib/bilheteira/email/send";
import { siteUrl } from "@/lib/bilheteira/site-url";
import { invoicingEnabled } from "@/lib/bilheteira/invoice.server";
import { countryName } from "./countries";

/**
 * Emails da loja online: confirmação ao cliente e aviso ao Museu (LOJA_EMAIL_AVISO).
 * Nunca lança: conta a tentativa e a tarefa agendada volta a tentar.
 */

/** Contacto da loja mostrado ao cliente (resposta ao email). */
export const shopContact = () => process.env.LOJA_EMAIL_CONTACTO || "geral@museulourinha.org";

const esc = (s: string) =>
  s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!);

const eur = (cents: number, locale: string) =>
  new Intl.NumberFormat(locale === "en" ? "en-IE" : "pt-PT", { style: "currency", currency: "EUR" }).format(cents / 100);

export function shippingLines(o: ShopOrder, locale: string): string[] {
  if (o.delivery !== "envio") return [];
  return [
    o.shipName,
    o.shipAddress,
    o.shipAddress2,
    [o.shipPostalCode, o.shipCity].filter(Boolean).join(" "),
    o.shipCountry ? countryName(o.shipCountry, locale) : null,
  ].filter((x): x is string => !!x);
}

async function customerEmail(o: ShopOrder, lines: ShopOrderLine[], site: string): Promise<Mail> {
  const t = await getTranslations({ locale: o.locale, namespace: "LojaEmail" });
  const L = o.locale;
  const orderUrl = `${site}/${L}/loja-online/encomenda/${o.id}?t=${o.accessToken}`;
  const azul = "#25408F";
  const lima = "#DFDA57";
  const font = "font-family:Arial,Helvetica,sans-serif;";
  const contact = shopContact();
  const lineRows = lines
    .map(
      (l) =>
        `<tr><td style="${font}padding:4px 0;font-size:15px">${l.qty} × ${esc(l.title)}</td><td align="right" style="${font}padding:4px 0;font-size:15px">${eur(l.totalCents, L)}</td></tr>`,
    )
    .join("");
  const shipRow = `<tr><td style="${font}padding:4px 0;font-size:15px">${esc(o.delivery === "envio" ? t("shipping") : t("pickup"))}</td><td align="right" style="${font}padding:4px 0;font-size:15px">${o.shippingCents ? eur(o.shippingCents, L) : esc(t("free"))}</td></tr>`;
  const where = o.delivery === "envio" ? shippingLines(o, L) : [t("pickupWhere")];
  const html = `<!doctype html><html lang="${L}"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width"><title>${esc(t("subject", { n: o.number }))}</title></head>
<body style="margin:0;padding:0;background:#f7f5f0">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#f7f5f0"><tr><td align="center" style="padding:24px 12px">
<table role="presentation" width="600" cellpadding="0" cellspacing="0" style="max-width:600px;width:100%;background:#ffffff">
  <tr><td style="background:${azul};padding:26px 30px"><img src="${site}/img/logo-branco.png" width="150" alt="Museu da Lourinhã" style="display:block;border:0"></td></tr>
  <tr><td style="height:6px;background:${lima};font-size:0;line-height:0">&nbsp;</td></tr>
  <tr><td style="${font}padding:30px 30px 10px">
    <div style="font-size:12px;letter-spacing:2px;text-transform:uppercase;color:#5d6475">${esc(t("eyebrow", { n: o.number }))}</div>
    <h1 style="${font}font-size:26px;line-height:1.2;color:${azul};margin:8px 0 12px">${esc(t("title"))}</h1>
    <p style="${font}font-size:16px;line-height:1.5;color:#161a24;margin:0 0 8px">${esc(t("hello", { name: o.buyerName }))}</p>
    <p style="${font}font-size:16px;line-height:1.5;color:#161a24;margin:0">${esc(o.delivery === "envio" ? t("nextShip") : t("nextPickup"))}</p>
  </td></tr>
  <tr><td style="padding:18px 30px">
    <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#f7f5f0;border-left:4px solid ${azul}"><tr><td style="padding:16px 18px">
      <table role="presentation" width="100%" cellpadding="0" cellspacing="0">${lineRows}${shipRow}
        <tr><td style="${font}padding-top:10px;border-top:2px solid #e4e4e4;font-size:14px;font-weight:bold;color:${azul};text-transform:uppercase;letter-spacing:1px">${esc(t("total"))}</td>
        <td align="right" style="${font}padding-top:10px;border-top:2px solid #e4e4e4;font-size:20px;font-weight:bold;color:${azul}">${eur(o.totalCents, L)}</td></tr>
      </table>
      <p style="${font}font-size:13px;color:#5d6475;margin:10px 0 0">${esc(t(invoicingEnabled() ? "invoiceAuto" : "invoice"))}</p>
    </td></tr></table>
  </td></tr>
  <tr><td style="${font}padding:0 30px 18px;font-size:15px;line-height:1.5;color:#161a24">
    <div style="font-size:13px;letter-spacing:2px;text-transform:uppercase;color:${azul};font-weight:bold;padding-bottom:6px">${esc(o.delivery === "envio" ? t("shipTo") : t("pickup"))}</div>
    ${where.map(esc).join("<br>")}
  </td></tr>
  <tr><td style="padding:0 30px 26px">
    <a href="${orderUrl}" style="${font}display:inline-block;background:${azul};color:#ffffff;text-decoration:none;font-weight:bold;font-size:14px;letter-spacing:1px;text-transform:uppercase;padding:14px 22px">${esc(t("viewOrder"))} →</a>
  </td></tr>
  <tr><td style="${font}background:#0f1733;color:#c9cfdc;font-size:13px;line-height:1.6;padding:22px 30px">
    ${esc(t("questions"))}<br><a href="mailto:${contact}" style="color:${lima}">${contact}</a> · <a href="tel:+351261414003" style="color:${lima}">+351 261 414 003</a>
  </td></tr>
</table></td></tr></table></body></html>`;
  const text = [
    t("title"),
    "",
    t("hello", { name: o.buyerName }),
    o.delivery === "envio" ? t("nextShip") : t("nextPickup"),
    "",
    ...lines.map((l) => `${l.qty} × ${l.title}: ${eur(l.totalCents, L)}`),
    `${o.delivery === "envio" ? t("shipping") : t("pickup")}: ${o.shippingCents ? eur(o.shippingCents, L) : t("free")}`,
    `${t("total")}: ${eur(o.totalCents, L)}`,
    "",
    `${o.delivery === "envio" ? t("shipTo") : t("pickup")}:`,
    ...where,
    "",
    `${t("viewOrder")}: ${orderUrl}`,
    "",
    `${t("questions")} ${contact} · +351 261 414 003`,
  ].join("\n");
  return { to: o.buyerEmail, subject: t("subject", { n: o.number }), html, text, replyTo: contact };
}

/** Aviso interno ao Museu (português). */
function museumEmail(o: ShopOrder, lines: ShopOrderLine[], site: string, to: string): Mail {
  const url = `${site}/backoffice/loja/encomendas/${o.id}`;
  const rows = [
    `Encomenda online n.º ${o.number} paga (${eur(o.totalCents, "pt")}).`,
    "",
    ...lines.map((l) => `${l.qty} × ${l.title}${l.sku ? ` [${l.sku}]` : ""}`),
    "",
    o.delivery === "envio" ? `Envio CTT (${o.shipZoneName ?? "—"}, ${(o.weightGrams / 1000).toFixed(2)} kg):` : "Levantamento no Museu.",
    ...shippingLines(o, "pt"),
    "",
    `Cliente: ${o.buyerName} · ${o.buyerEmail}${o.buyerPhone ? ` · ${o.buyerPhone}` : ""}`,
    o.note ? `Nota do cliente: ${o.note}` : "",
    o.needsAttention ? "ATENÇÃO: foi paga depois de expirar e pode faltar stock." : "",
    "",
    `Ver no backoffice: ${url}`,
  ].filter((x, i, a) => x !== "" || a[i - 1] !== "");
  const text = rows.join("\n");
  return {
    to,
    subject: `Loja online: encomenda ${o.number} paga${o.needsAttention ? " (verificar stock)" : ""}`,
    text,
    html: `<pre style="font-family:Arial,Helvetica,sans-serif;font-size:15px;line-height:1.5;white-space:pre-wrap">${esc(text).replace(esc(url), `<a href="${url}">${esc(url)}</a>`)}</pre>`,
    replyTo: o.buyerEmail,
  };
}

/** Envia o que falta (cliente e Museu). Devolve true se o email do cliente seguiu. */
export async function sendShopEmails(orderId: string, opts: { force?: boolean } = {}): Promise<boolean> {
  const db = getDb();
  const [o] = await db.select().from(shopOrders).where(eq(shopOrders.id, orderId));
  if (!o || o.status !== "paid") return false;
  const lines = await db.select().from(shopOrderLines).where(eq(shopOrderLines.orderId, o.id)).orderBy(asc(shopOrderLines.sort));
  const site = siteUrl();
  let sent = false;
  if (!o.emailSentAt || opts.force) {
    try {
      await sendMail(await customerEmail(o, lines, site));
      await db.update(shopOrders).set({ emailSentAt: new Date(), emailAttempts: o.emailAttempts + 1 }).where(eq(shopOrders.id, o.id));
      sent = true;
    } catch (e) {
      console.error("[loja] email ao cliente falhou", o.number, e);
      await db.update(shopOrders).set({ emailAttempts: o.emailAttempts + 1 }).where(eq(shopOrders.id, o.id));
    }
  }
  const notify = process.env.LOJA_EMAIL_AVISO;
  if (notify && !o.museumNotifiedAt) {
    try {
      await sendMail(museumEmail(o, lines, site, notify));
      await db.update(shopOrders).set({ museumNotifiedAt: new Date() }).where(eq(shopOrders.id, o.id));
    } catch (e) {
      console.error("[loja] aviso ao Museu falhou", o.number, e);
    }
  }
  return sent;
}
