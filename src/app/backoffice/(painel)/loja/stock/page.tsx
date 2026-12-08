import Link from "next/link";
import { requireAdmin } from "@/lib/auth/session";
import { stockHistory, stockRows } from "@/lib/backoffice/shop-queries";
import { LOW_STOCK } from "@/lib/shop/catalog";
import { MovesTable } from "@/components/backoffice/loja/MovesTable";
import { StockAdjustForm } from "@/components/backoffice/loja/StockAdjustForm";

export const metadata = { title: "Loja · Stock" };

type Props = { searchParams: Promise<{ baixo?: string }> };

export default async function StockPage({ searchParams }: Props) {
  await requireAdmin();
  const { baixo } = await searchParams;
  const [all, moves] = await Promise.all([
    stockRows(),
    stockHistory({ limit: 50 }),
  ]);
  const low = all.filter((r) => r.active && r.stock <= LOW_STOCK);
  const rows = baixo ? low : all;

  return (
    <>
      <h1 className="bo-h1">Stock da loja</h1>
      <p className="bo-sub">
        Stock online, acertado à mão: entradas de mercadoria, vendas na loja
        física, quebras e contagens. Tudo fica no histórico. Stock baixo:{" "}
        {LOW_STOCK} ou menos.
      </p>
      <nav aria-label="Ver" className="bo-tabs" style={{ marginBottom: 16 }}>
        <Link
          aria-current={!baixo ? "page" : undefined}
          className={`bo-btn-sm${!baixo ? " on" : ""}`}
          href="/backoffice/loja/stock"
        >
          Todos ({all.length})
        </Link>
        <Link
          aria-current={baixo ? "page" : undefined}
          className={`bo-btn-sm${baixo ? " on" : ""}`}
          href="/backoffice/loja/stock?baixo=1"
        >
          Stock baixo ou esgotado ({low.length})
        </Link>
      </nav>
      <div className="bo-section bo-scroll">
        <table className="bo-table">
          <thead>
            <tr>
              <th>Produto</th>
              <th>Referência</th>
              <th className="num">Stock</th>
              <th>Acertar</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((r) => (
              <tr key={r.key}>
                <td>
                  <Link href={`/backoffice/loja/produtos/${r.productId}#stock`}>
                    {r.name}
                  </Link>
                  {r.variant && <span> · {r.variant}</span>}
                  {r.status === "draft" && (
                    <span className="bo-muted"> · rascunho</span>
                  )}
                  {!r.active && (
                    <span className="bo-muted"> · não está à venda</span>
                  )}
                </td>
                <td className="bo-muted">{r.sku ?? "—"}</td>
                <td className="num">
                  {r.stock <= 0 ? (
                    <span className="bo-badge bad">0</span>
                  ) : r.stock <= LOW_STOCK ? (
                    <span className="bo-badge warn">{r.stock}</span>
                  ) : (
                    r.stock
                  )}
                </td>
                <td>
                  <StockAdjustForm
                    compact
                    productId={r.productId}
                    variantId={r.variantId}
                  />
                </td>
              </tr>
            ))}
            {!rows.length && (
              <tr>
                <td className="bo-muted" colSpan={4}>
                  {baixo
                    ? "Nenhum produto com stock baixo."
                    : "Ainda não há produtos."}
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
      <div className="bo-section">
        <h2 className="bo-h2">Últimos movimentos</h2>
        {moves.length ? (
          <MovesTable moves={moves} showProduct />
        ) : (
          <p className="bo-muted">Ainda não há movimentos.</p>
        )}
      </div>
    </>
  );
}
