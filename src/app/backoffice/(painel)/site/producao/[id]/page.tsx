import Link from "next/link";
import { eq } from "drizzle-orm";
import { notFound } from "next/navigation";
import { requirePerm } from "@/lib/auth/session";
import { getDb } from "@/lib/db";
import { publications } from "@/lib/db/schema";
import { deletePublication } from "@/lib/backoffice/research-actions";
import { PublicationForm } from "@/components/backoffice/PublicationForm";
import { ConfirmButton } from "@/components/backoffice/ConfirmButton";

export const metadata = { title: "Produção científica" };

type Props = { params: Promise<{ id: string }>; searchParams: Promise<{ tipo?: string; ok?: string }> };

export default async function PublicacaoPage({ params, searchParams }: Props) {
  await requirePerm("site.producao");
  const { id } = await params;
  const { tipo, ok } = await searchParams;
  const isNew = id === "novo";
  let p: typeof publications.$inferSelect | undefined;
  if (!isNew) {
    if (!/^[0-9a-f-]{36}$/i.test(id)) notFound();
    [p] = await getDb().select().from(publications).where(eq(publications.id, id));
    if (!p) notFound();
  }
  const kind = p?.kind ?? (tipo === "livros" ? "book" : "article");
  const back = `/backoffice/site/producao${kind === "book" ? "?tipo=livros" : ""}`;
  return (
    <>
      <p className="bo-muted">
        <Link href={back}>← Produção científica</Link>
      </p>
      <h1 className="bo-h1">{isNew ? (kind === "book" ? "Novo livro ou capítulo" : "Novo artigo ou dataset") : `${kind === "book" ? "Livro" : "Artigo"} de ${p!.year}`}</h1>
      {ok && <p className="bo-msg ok" style={{ marginBottom: 16 }}>Adicionado. Já aparece no site.</p>}
      <div className="bo-section">
        <PublicationForm kind={kind} publication={p} />
      </div>
      {p && (
        <form action={deletePublication.bind(null, p.id)}>
          <ConfirmButton message="Apagar esta publicação? Esta ação não se pode desfazer (para esconder sem apagar, desligue “Visível no site”).">
            Apagar publicação
          </ConfirmButton>
        </form>
      )}
    </>
  );
}
