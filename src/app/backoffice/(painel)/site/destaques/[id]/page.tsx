import Link from "next/link";
import { eq } from "drizzle-orm";
import { notFound } from "next/navigation";
import { requirePerm } from "@/lib/auth/session";
import { getDb } from "@/lib/db";
import { siteHighlights } from "@/lib/db/schema";
import { deleteHighlight } from "@/lib/backoffice/site-actions";
import { HighlightForm } from "@/components/backoffice/HighlightForm";
import { ConfirmButton } from "@/components/backoffice/ConfirmButton";

export const metadata = { title: "Destaque" };

/** Editar um destaque, ou criar (/backoffice/site/destaques/novo). */
export default async function DestaquePage({ params }: { params: Promise<{ id: string }> }) {
  await requirePerm("site.destaques");
  const { id } = await params;
  const isNew = id === "novo";
  let h: typeof siteHighlights.$inferSelect | undefined;
  if (!isNew) {
    if (!/^[0-9a-f-]{36}$/i.test(id)) notFound();
    [h] = await getDb().select().from(siteHighlights).where(eq(siteHighlights.id, id));
    if (!h) notFound();
  }
  return (
    <>
      <p className="bo-muted">
        <Link href="/backoffice/site/destaques">← Destaques</Link>
      </p>
      <h1 className="bo-h1">{isNew ? "Novo destaque" : h!.titlePt}</h1>
      <p className="bo-sub">Os campos em inglês são opcionais: sem eles, o site em inglês mostra o texto português.</p>
      <div className="bo-section">
        <HighlightForm highlight={h} />
      </div>
      {h && (
        <form action={deleteHighlight.bind(null, h.id)}>
          <ConfirmButton message="Apagar este destaque? Esta ação não se pode desfazer.">Apagar destaque</ConfirmButton>
        </form>
      )}
    </>
  );
}
