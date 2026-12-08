import { mkdir, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { Resend } from "resend";

/**
 * Envio de emails. Com RESEND_API_KEY envia pelo Resend; sem ela (desenvolvimento)
 * grava o email em HTML numa pasta temporária, para se poder ver no browser.
 *
 * O remetente (BILHETEIRA_EMAIL_FROM) tem de ser de um domínio verificado no Resend
 * (registos DNS em museulourinha.org).
 */
export type Mail = {
  to: string;
  subject: string;
  html: string;
  text: string;
  replyTo?: string;
  /** Imagens inline (referidas no HTML como cid:<contentId>). */
  inline?: { filename: string; content: Buffer; contentId: string }[];
};

/** Há envio real de emails (Resend configurado)? Sem isto, os emails só ficam gravados localmente. */
export const mailConfigured = () => Boolean(process.env.RESEND_API_KEY && process.env.BILHETEIRA_EMAIL_FROM);

export async function sendMail(m: Mail): Promise<{ id: string }> {
  const key = process.env.RESEND_API_KEY;
  if (!key) return saveLocally(m);

  const from = process.env.BILHETEIRA_EMAIL_FROM;
  if (!from) throw new Error("BILHETEIRA_EMAIL_FROM não está definido");
  const { data, error } = await new Resend(key).emails.send({
    from,
    to: m.to,
    subject: m.subject,
    html: m.html,
    text: m.text,
    replyTo: m.replyTo,
    attachments: m.inline?.map((a) => ({ filename: a.filename, content: a.content, contentId: a.contentId })),
  });
  if (error || !data) throw new Error(`Resend: ${error?.message ?? "sem resposta"}`);
  return { id: data.id };
}

async function saveLocally(m: Mail): Promise<{ id: string }> {
  const dir = join(tmpdir(), "bilheteira-emails");
  await mkdir(dir, { recursive: true });
  let html = m.html;
  for (const a of m.inline ?? [])
    html = html.replaceAll(`cid:${a.contentId}`, `data:image/png;base64,${a.content.toString("base64")}`);
  const id = `${Date.now()}-${m.to.replace(/[^a-z0-9]/gi, "_")}`;
  const file = join(dir, `${id}.html`);
  await writeFile(file, `<!-- Para: ${m.to} | Assunto: ${m.subject} -->\n${html}`);
  console.log(`[bilheteira] email (não enviado, sem RESEND_API_KEY) gravado em ${file}`);
  return { id };
}
