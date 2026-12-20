import Link from "next/link";
import { requirePerm } from "@/lib/auth/session";
import { catalogCounts, categoryTree } from "@/lib/backoffice/shop-queries";
import { reorderShopCategories } from "@/lib/backoffice/shop-actions";
import { Sortable } from "@/components/backoffice/Sortable";
import { EditLink } from "@/components/backoffice/EditLink";

export const metadata = { title: "Loja · Categorias" };

const n = (k: number) => `${k} produto${k === 1 ? "" : "s"}`;

export default async function CategoriasPage() {
  await requirePerm("loja.categorias");
  const [tree, counts] = await Promise.all([categoryTree(), catalogCounts()]);
  const edit = (id: string) => `/backoffice/loja/categorias/${id}`;

  return (
    <>
      <h1 className="bo-h1">Categorias da loja</h1>
      <p className="bo-sub">
        A ordem aqui é a ordem no menu da loja (arraste pela pega ⋮⋮). Cada
        categoria principal tem banner, texto e cor; as subcategorias aparecem
        como filtros.
      </p>
      <p style={{ marginBottom: 16 }}>
        <Link className="btn btn-az" href="/backoffice/loja/categorias/nova">
          Adicionar categoria
        </Link>
      </p>
      <div className="bo-section">
        <h2 className="bo-h2">Categorias principais</h2>
        <Sortable
          className="bo-list"
          items={tree.map((c) => ({
            id: c.id,
            label: c.namePt,
            className: c.active ? undefined : "off",
            content: (
              <div>
                <Link href={edit(c.id)}>{c.namePt}</Link>
                <small>
                  {c.children.length} subcategorias ·{" "}
                  {n(counts.byCat.get(c.id) ?? 0)} diretos
                  {!c.nameEn && " · sem inglês"}
                  {!c.active && " · oculta"}
                </small>
              </div>
            ),
            edit: <EditLink href={edit(c.id)} label={c.namePt} />,
          }))}
          onReorder={reorderShopCategories.bind(null, null)}
        />
      </div>
      {tree.map((c) => (
        <div className="bo-section" key={c.id}>
          <h2 className="bo-h2">
            {c.namePt}{" "}
            <small className="bo-muted">
              › subcategorias ({c.children.length})
            </small>
          </h2>
          {c.children.length ? (
            <Sortable
              className="bo-list"
              items={c.children.map((s) => ({
                id: s.id,
                label: s.namePt,
                className: s.active ? undefined : "off",
                content: (
                  <div>
                    <Link href={edit(s.id)}>{s.namePt}</Link>
                    <small>
                      {n(counts.byCat.get(s.id) ?? 0)}
                      {!s.nameEn && " · sem inglês"}
                      {!s.active && " · oculta"}
                    </small>
                  </div>
                ),
                edit: <EditLink href={edit(s.id)} label={s.namePt} />,
              }))}
              onReorder={reorderShopCategories.bind(null, c.id)}
            />
          ) : (
            <p className="bo-muted">Sem subcategorias.</p>
          )}
          <p style={{ marginTop: 10 }}>
            <Link
              className="bo-btn-sm"
              href={`/backoffice/loja/categorias/nova?em=${c.id}`}
            >
              + Subcategoria
            </Link>
          </p>
        </div>
      ))}
    </>
  );
}
