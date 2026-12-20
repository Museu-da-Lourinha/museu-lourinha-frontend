/* eslint-disable @next/next/no-img-element */
import Link from "next/link";
import { requirePerm } from "@/lib/auth/session";
import { categoryTree, listProducts } from "@/lib/backoffice/shop-queries";
import { eur } from "@/lib/backoffice/format";
import { LOW_STOCK, saleActive } from "@/lib/shop/catalog";
import { lisbonToday } from "@/lib/bilheteira/availability";
import { Select } from "@/components/backoffice/Select";

export const metadata = { title: "Loja · Produtos" };

type Props = {
  searchParams: Promise<{ q?: string; cat?: string; estado?: string }>;
};

export default async function ProdutosPage({ searchParams }: Props) {
  await requirePerm("loja.produtos");
  const sp = await searchParams;
  const [tree, rows] = await Promise.all([
    categoryTree(),
    listProducts({ q: sp.q?.trim(), cat: sp.cat, status: sp.estado }),
  ]);
  const today = lisbonToday().date;
  const filtered = !!(sp.q || sp.cat || sp.estado);

  return (
    <>
      <h1 className="bo-h1">Produtos da loja</h1>
      <p className="bo-sub">
        A Loja Online ainda está fechada ao público: pode ir carregando os
        produtos. Só os <b>publicados</b> vão aparecer quando a loja abrir.
      </p>
      <p style={{ marginBottom: 16 }}>
        <Link className="btn btn-az" href="/backoffice/loja/produtos/novo">
          Adicionar produto
        </Link>
      </p>
      <form className="bo-filters">
        <label style={{ flex: "1 1 240px" }}>
          Pesquisa
          <input
            defaultValue={sp.q}
            name="q"
            placeholder="nome, referência ou EAN/ISBN"
            type="search"
          />
        </label>
        <label>
          Categoria
          <Select
            defaultValue={sp.cat ?? ""}
            name="cat"
            options={[
              { value: "", label: "Todas" },
              ...tree.flatMap((c) => [
                { value: c.id, label: c.namePt },
                ...c.children.map((s) => ({
                  value: s.id,
                  label: `   ${c.namePt} › ${s.namePt}`,
                })),
              ]),
            ]}
          />
        </label>
        <label>
          Estado
          <Select
            defaultValue={sp.estado ?? ""}
            name="estado"
            options={[
              { value: "", label: "Todos" },
              { value: "published", label: "Publicados" },
              { value: "draft", label: "Rascunhos" },
            ]}
          />
        </label>
        <button className="btn btn-az" type="submit">
          Filtrar
        </button>
        {filtered && (
          <Link className="bo-btn-sm" href="/backoffice/loja/produtos">
            Limpar
          </Link>
        )}
      </form>
      <div className="bo-section bo-scroll">
        <table className="bo-table bo-shop-table">
          <thead>
            <tr>
              <th aria-label="Foto" />
              <th>Produto</th>
              <th>Categorias</th>
              <th className="num">Preço</th>
              <th className="num">Stock</th>
              <th>Estado</th>
            </tr>
          </thead>
          <tbody>
            {rows.map(({ p, stock, variants, cover, cats }) => (
              <tr key={p.id}>
                <td className="bo-thumb">
                  {cover ? (
                    <img alt="" src={cover} />
                  ) : (
                    <span className="bo-muted">—</span>
                  )}
                </td>
                <td>
                  <Link href={`/backoffice/loja/produtos/${p.id}`}>
                    {p.namePt}
                  </Link>
                  <div className="bo-muted">
                    {[
                      p.sku,
                      variants
                        ? `${variants} variante${variants === 1 ? "" : "s"}`
                        : null,
                      !p.nameEn && "sem inglês",
                    ]
                      .filter(Boolean)
                      .join(" · ")}
                  </div>
                </td>
                <td className="bo-muted">{cats.join(", ") || "—"}</td>
                <td className="num">
                  {saleActive(p, today) ? (
                    <>
                      <s className="bo-muted">{eur(p.priceCents)}</s>{" "}
                      {eur(p.salePriceCents!)}
                    </>
                  ) : (
                    eur(p.priceCents)
                  )}
                </td>
                <td className="num">
                  {stock <= 0 ? (
                    <span className="bo-badge bad">Esgotado</span>
                  ) : stock <= LOW_STOCK ? (
                    <span className="bo-badge warn">{stock}</span>
                  ) : (
                    stock
                  )}
                </td>
                <td>
                  {p.status === "published" ? (
                    <span className="bo-badge ok">Publicado</span>
                  ) : (
                    <span className="bo-badge mute">Rascunho</span>
                  )}
                </td>
              </tr>
            ))}
            {!rows.length && (
              <tr>
                <td className="bo-muted" colSpan={6}>
                  {filtered
                    ? "Nenhum produto com estes filtros."
                    : "Ainda não há produtos. Comece por “Adicionar produto”."}
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </>
  );
}
