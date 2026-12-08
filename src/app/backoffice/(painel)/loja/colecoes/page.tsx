import Link from "next/link";
import { requireAdmin } from "@/lib/auth/session";
import { allCollections, catalogCounts } from "@/lib/backoffice/shop-queries";
import { reorderShopCollections } from "@/lib/backoffice/shop-actions";
import { Sortable } from "@/components/backoffice/Sortable";
import { EditLink } from "@/components/backoffice/EditLink";

export const metadata = { title: "Loja · Coleções" };

export default async function ColecoesPage() {
  await requireAdmin();
  const [list, counts] = await Promise.all([allCollections(), catalogCounts()]);
  const edit = (id: string) => `/backoffice/loja/colecoes/${id}`;
  return (
    <>
      <h1 className="bo-h1">Coleções da loja</h1>
      <p className="bo-sub">
        Grupos que atravessam as categorias (ex.: uma área do Museu, uma
        exposição, “Natal”). Um produto pode estar em várias. Os produtos
        juntam-se a uma coleção na página de cada produto.
      </p>
      <p style={{ marginBottom: 16 }}>
        <Link className="btn btn-az" href="/backoffice/loja/colecoes/nova">
          Adicionar coleção
        </Link>
      </p>
      <div className="bo-section">
        {list.length ? (
          <Sortable
            className="bo-list"
            items={list.map((c) => {
              const k = counts.byColl.get(c.id) ?? 0;
              return {
                id: c.id,
                label: c.namePt,
                className: c.active ? undefined : "off",
                content: (
                  <div>
                    <Link href={edit(c.id)}>{c.namePt}</Link>
                    <small>
                      {k} produto{k === 1 ? "" : "s"}
                      {!c.nameEn && " · sem inglês"}
                      {!c.active && " · oculta"}
                    </small>
                  </div>
                ),
                edit: <EditLink href={edit(c.id)} label={c.namePt} />,
              };
            })}
            onReorder={reorderShopCollections}
          />
        ) : (
          <p className="bo-muted">Ainda não há coleções.</p>
        )}
      </div>
    </>
  );
}
