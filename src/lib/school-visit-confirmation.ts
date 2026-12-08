import type { SchoolVisit } from "@/lib/db/schema";
import { sendMail } from "@/lib/bilheteira/email/send";
import { siteUrl } from "@/lib/bilheteira/site-url";

/**
 * Email de confirmação ao professor depois de a equipa aceitar o pedido de visita.
 * O texto é o do Museu (PT); a equipa pode editá-lo no backoffice antes de enviar.
 * A versão inglesa (pedidos feitos no site em inglês) ainda precisa de ser revista pelo Museu.
 */

const MONTHS_PT = ["janeiro", "fevereiro", "março", "abril", "maio", "junho", "julho", "agosto", "setembro", "outubro", "novembro", "dezembro"];
const MONTHS_EN = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];

export function confirmationDraft(v: Pick<SchoolVisit, "teacher" | "visitDate" | "arrival" | "locale">, guide: string) {
  const [y, m, d] = v.visitDate.split("-").map(Number);
  const time = v.arrival.slice(0, 5);
  if (v.locale === "en") {
    return {
      subject: "Confirmation of your visit to the Museu da Lourinhã",
      body: [
        `Good afternoon ${v.teacher},`,
        `This email is to acknowledge receipt of your form and to confirm your guided visit to the Museu da Lourinhã on ${d} ${MONTHS_EN[m - 1]} ${y}, at ${time}.`,
        "If you have any questions, please do not hesitate to contact us.",
        "Thank you for choosing us.",
        `Kind regards,\n${guide}`,
      ].join("\n\n"),
    };
  }
  return {
    subject: "Confirmação da visita ao Museu da Lourinhã",
    body: [
      `Boa tarde Professor(a) ${v.teacher},`,
      `Serve o presente e-mail para acusar a recepção do formulário, ficando assim confirmada a Visita Guiada ao Museu da Lourinhã no dia ${d} de ${MONTHS_PT[m - 1]} de ${y}, às ${time.replace(":", "h")}.`,
      "Caso tenha alguma questão, não hesite em contactar-nos.",
      "Obrigada pela preferência.",
      `Com os melhores cumprimentos,\n${guide}`,
    ].join("\n\n"),
  };
}

const esc = (s: string) =>
  s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!);

/** Envia o texto (já editado pela equipa) com o cabeçalho e o rodapé do Museu. */
export async function sendConfirmationEmail(to: string, subject: string, body: string, locale: string) {
  const site = siteUrl();
  const azul = "#25408F";
  const lima = "#DFDA57";
  const font = "font-family:Arial,Helvetica,sans-serif;";
  const paras = body
    .split(/\n{2,}/)
    .map((p) => p.trim())
    .filter(Boolean)
    .map((p) => `<p style="${font}font-size:16px;line-height:1.55;color:#161a24;margin:0 0 16px">${esc(p).replace(/\n/g, "<br>")}</p>`)
    .join("");
  const questions = locale === "en" ? "Questions?" : "Dúvidas?";

  const html = `<!doctype html><html lang="${locale === "en" ? "en" : "pt"}"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width"><title>${esc(subject)}</title></head>
<body style="margin:0;padding:0;background:#f7f5f0">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#f7f5f0"><tr><td align="center" style="padding:24px 12px">
<table role="presentation" width="600" cellpadding="0" cellspacing="0" style="max-width:600px;width:100%;background:#ffffff">
  <tr><td style="background:${azul};padding:26px 30px">
    <img src="${site}/img/logo-branco.png" width="150" alt="Museu da Lourinhã" style="display:block;border:0">
  </td></tr>
  <tr><td style="height:6px;background:${lima};font-size:0;line-height:0">&nbsp;</td></tr>
  <tr><td style="padding:30px 30px 14px">${paras}</td></tr>
  <tr><td style="${font}background:#0f1733;color:#c9cfdc;font-size:13px;line-height:1.6;padding:22px 30px">
    ${questions}<br>
    <a href="mailto:visitasml@museulourinha.org" style="color:${lima}">visitasml@museulourinha.org</a> · <a href="tel:+351261414003" style="color:${lima}">+351 261 414 003</a>
  </td></tr>
</table></td></tr></table></body></html>`;

  const replyTo = process.env.SCHOOL_VISITS_EMAIL || "visitasml@museulourinha.org";
  await sendMail({ to, subject, html, text: body, replyTo });
}
