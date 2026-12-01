import { asc, eq } from "drizzle-orm";
import { getDb } from "@/lib/db";
import { teamMembers } from "@/lib/db/schema";
import type { TeamCardData } from "@/components/investigacao/types";

/** Equipa de investigação: conversão entre o texto simples do backoffice e o HTML do cartão. */

const esc = (s: string) => s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!);
const ONLY_LINK = /^(\S+@\S+\.\S+|https:\/\/\S+)$/;

/** Escapa e transforma emails e endereços https em ligações. */
export function linkify(text: string): string {
  return esc(text)
    .replace(/\bhttps:\/\/[^\s<"']+[^\s<"'.,;:!?)]/g, (u) => `<a href="${u}" target="_blank" rel="noopener">${u}</a>`)
    .replace(/(?<![\w/.@-])([\w.+-]+@[\w-]+(?:\.[\w-]+)+)/g, '<a href="mailto:$1">$1</a>');
}

export const affHtml = (s: string | null) => (s ?? "").split("\n").map((l) => linkify(l.trim())).filter(Boolean).join("<br/>");
export const bioHtml = (s: string | null) =>
  (s ?? "")
    .split(/\n\s*\n/)
    .map((p) => p.trim())
    .filter(Boolean)
    // Parágrafo só com um email/endereço: afastado do texto, como no protótipo.
    .map((p) => `<p${ONLY_LINK.test(p) ? ' style="margin-top:10px"' : ""}>${linkify(p).replace(/\n/g, "<br/>")}</p>`)
    .join("");

const MORE: Record<string, [string, string]> = { pt: ["Ler mais", "Ler menos"], en: ["Read more", "Read less"] };

/** Cartões no formato do protótipo, a partir da base de dados (só membros ativos). */
export async function teamCards(locale: string): Promise<TeamCardData[]> {
  const rows = await getDb().select().from(teamMembers).where(eq(teamMembers.active, true)).orderBy(asc(teamMembers.sort), asc(teamMembers.namePt));
  const en = locale === "en";
  return rows.map((m) => {
    const name = (en && m.nameEn) || m.namePt;
    return {
      cls: "role team reveal",
      img: { src: m.photo || "/img/ic-pegada-azulao.png", alt: name, par: false, style: m.photoPosition ? `object-position:${m.photoPosition}` : null },
      role: (en && m.roleEn) || m.rolePt,
      name,
      aff: affHtml((en && m.affEn) || m.affPt),
      bio: bioHtml((en && m.bioEn) || m.bioPt),
      more: MORE[en ? "en" : "pt"],
    };
  });
}
