import Link from "next/link";
import { asc, eq } from "drizzle-orm";
import { notFound } from "next/navigation";
import { requirePerm } from "@/lib/auth/session";
import { getDb } from "@/lib/db";
import { gealDocuments } from "@/lib/db/schema";
import { deleteDocument } from "@/lib/backoffice/geal-actions";
import { DocumentForm } from "@/components/backoffice/DocumentForm";
import { ConfirmButton } from "@/components/backoffice/ConfirmButton";

export const metadata = { title: "GEAL · Documento" };

export default async function DocumentPage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ ok?: string }> }) {
  await requirePerm("site.geal");
  const { id } = await params;
  const { ok } = await searchParams;
  const db = getDb();
  let d: typeof gealDocuments.$inferSelect | undefined;
  if (id !== "novo") {
    if (!/^[0-9a-f-]{36}$/i.test(id)) notFound();
    [d] = await db.select().from(gealDocuments).where(eq(gealDocuments.id, id));
    if (!d) notFound();
  }
  // Grupos já usados, para escolher sem ter de os escrever de novo.
  const all = await db.select({ pt: gealDocuments.groupPt, en: gealDocuments.groupEn }).from(gealDocuments).orderBy(asc(gealDocuments.groupPt));
  const groups = [...new Map(all.map((g) => [g.pt, g])).values()];
  return (
    <>
      <p className="bo-muted">
        <Link href="/backoffice/site/geal#assembleia-geral">← GEAL · Órgãos e documentos</Link>
      </p>
      <h1 className="bo-h1">{d ? d.labelPt : "Novo documento"}</h1>
      <p className="bo-sub">{d ? `${d.year} · ${d.groupPt}` : "Os documentos aparecem por ano e por grupo, na secção Assembleia Geral."}</p>
      <div className="bo-section">
        <DocumentForm doc={d} groups={groups} ok={ok === "1"} />
      </div>
      {d && (
        <form action={deleteDocument.bind(null, d.id)}>
          <ConfirmButton message={`Remover “${d.labelPt}” (${d.year})? O documento deixa de aparecer no site.`}>Remover</ConfirmButton>
        </form>
      )}
    </>
  );
}
