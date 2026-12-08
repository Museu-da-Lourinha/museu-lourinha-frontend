/* eslint-disable @next/next/no-img-element */
import Link from "next/link";
import { eq } from "drizzle-orm";
import { notFound } from "next/navigation";
import { requireAdmin } from "@/lib/auth/session";
import { getDb } from "@/lib/db";
import { shopCollections } from "@/lib/db/schema";
import { collectionProducts } from "@/lib/backoffice/shop-queries";
import {
  deleteShopCollection,
  reorderCollectionProducts,
} from "@/lib/backoffice/shop-actions";
import { ShopCollectionForm } from "@/components/backoffice/loja/ShopCollectionForm";
import { Sortable } from "@/components/backoffice/Sortable";
import { ConfirmButton } from "@/components/backoffice/ConfirmButton";

export const metadata = { title: "Loja · Coleção" };

type Props = {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ ok?: string }>;
};

export default async function ColecaoPage({ params, searchParams }: Props) {
  await requireAdmin();
  const { id } = await params;
  const { ok } = await searchParams;
  const isNew = id === "nova";
  let c: typeof shopCollections.$inferSelect | undefined;
  if (!isNew) {
    if (!/^[0-9a-f-]{36}$/i.test(id)) notFound();
    [c] = await getDb()
      .select()
      .from(shopCollections)
      .where(eq(shopCollections.id, id));
    if (!c) notFound();
  }
  const prods = c ? await collectionProducts(c.id) : [];

  return (
    <>
      <p className="bo-muted">
        <Link href="/backoffice/loja/colecoes">← Coleções da loja</Link>
      </p>
      <h1 className="bo-h1">{c ? c.namePt : "Nova coleção"}</h1>
      {ok && (
        <p className="bo-msg ok">
          Criada. Junte produtos a esta coleção na página de cada produto.
        </p>
      )}
      <div className="bo-section">
        <ShopCollectionForm collection={c} />
      </div>
      {c && (
        <div className="bo-section">
          <h2 className="bo-h2">
            Produtos <small className="bo-muted">({prods.length})</small>
          </h2>
          {prods.length ? (
            <>
              <p className="bo-muted" style={{ marginBottom: 12 }}>
                A ordem aqui é a ordem na página da coleção.
              </p>
              <Sortable
                className="bo-list"
                items={prods.map((p) => ({
                  id: p.id,
                  label: p.name,
                  className: p.status === "published" ? undefined : "off",
                  content: (
                    <div className="bo-shop-li">
                      {p.cover ? <img alt="" src={p.cover} /> : <span />}
                      <div>
                        <Link href={`/backoffice/loja/produtos/${p.id}`}>
                          {p.name}
                        </Link>
                        {p.status !== "published" && <small>rascunho</small>}
                      </div>
                    </div>
                  ),
                }))}
                onReorder={reorderCollectionProducts.bind(null, c.id)}
              />
            </>
          ) : (
            <p className="bo-muted">
              Ainda sem produtos. Junte-os na página de cada produto (secção
              Coleções).
            </p>
          )}
        </div>
      )}
      {c && (
        <form action={deleteShopCollection.bind(null, c.id)}>
          <ConfirmButton
            message={`Apagar a coleção “${c.namePt}”? Os produtos não são apagados.`}
          >
            Apagar coleção
          </ConfirmButton>
        </form>
      )}
    </>
  );
}
