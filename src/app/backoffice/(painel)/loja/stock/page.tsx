import Link from "next/link";
import { requirePerm } from "@/lib/auth/session";
import { stockHistory, stockRows } from "@/lib/backoffice/shop-queries";
import { LOW_STOCK } from "@/lib/shop/catalog";
import { MovesTable } from "@/components/backoffice/loja/MovesTable";
import { StockAdjustForm } from "@/components/backoffice/loja/StockAdjustForm";
import { StockSyncButton } from "@/components/backoffice/loja/StockSyncButton";
import { eq } from "drizzle-orm";
import { getDb } from "@/lib/db";
import { shopSettings } from "@/lib/db/schema";
import { dateTime } from "@/lib/backoffice/format";
import { vendusStockEnabled } from "@/lib/shop/vendus-stock.server";
import { vendusCatalogSync } from "@/lib/vendus/sync";

export const metadata = { title: "Loja · Stock" };

type Props = { searchParams: Promise<{ baixo?: string }> };

export default async function StockPage({ searchParams }: Props) {
  await requirePerm("loja.stock");
  const { baixo } = await searchParams;
  const [all, moves] = await Promise.all([
    stockRows(),
    stockHistory({ limit: 50 }),
  ]);
  const low = all.filter((r) => r.active && r.stock <= LOW_STOCK);
  const rows = baixo ? low : all;
  const vendus = vendusStockEnabled();
  const [settings] = vendus
    ? await getDb().select({ at: shopSettings.stockSyncedAt, problems: shopSettings.vendusProblems }).from(shopSettings).where(eq(shopSettings.id, 1))
    : [];
  const twoWay = vendusCatalogSync();
  const unlinked = all.filter((r) => r.vendusError);

  return (
    <>
      <h1 className="bo-h1">Stock da loja</h1>
      {vendus ? (
        <>
          <p className="bo-sub">
            O stock vem do <strong>Vendus</strong>, que também é usado no POS. Os acertos feitos aqui
            (entradas, quebras, contagens) vão para o Vendus. <strong>Disponível</strong> = stock no Vendus menos o
            que está reservado em encomendas online por pagar ou em vendas cuja fatura ainda não saiu. Stock baixo:{" "}
            {LOW_STOCK} ou menos.
          </p>
          <div className="bo-section bo-sync-row">
            <p>
              Última leitura completa do Vendus: <strong>{dateTime(settings?.at)}</strong>. A loja volta a ler sozinha
              a cada 5 minutos com visitas, a caixa a cada 2, e o checkout lê sempre os artigos do carrinho.
            </p>
            <StockSyncButton />
          </div>
          {twoWay && (
            <p className="bo-muted" style={{ marginBottom: 16 }}>
              Os produtos também se sincronizam com o Vendus nos dois sentidos: nome, preço, IVA e ativo. Um produto
              criado no Vendus na categoria <strong>Loja</strong> aparece aqui como rascunho, para lhe juntar fotos,
              texto em inglês e peso antes de o publicar.
            </p>
          )}
          {settings?.problems && settings.problems.length > 0 && (
            <div className="bo-msg warn" style={{ marginBottom: 16 }}>
              <p>Na última sincronização com o Vendus:</p>
              <ul>
                {settings.problems.map((x) => (
                  <li key={x}>{x}</li>
                ))}
              </ul>
            </div>
          )}
          {unlinked.length > 0 && (
            <p className="bo-msg warn" style={{ marginBottom: 16 }}>
              {unlinked.length} artigo(s) sem ligação ao Vendus: o stock deles não é atualizado. Abra o produto e
              guarde-o para o criar ou ligar no Vendus.
            </p>
          )}
        </>
      ) : (
        <p className="bo-sub">
          Stock online, acertado à mão: entradas de mercadoria, vendas na loja
          física, quebras e contagens. Tudo fica no histórico. Stock baixo:{" "}
          {LOW_STOCK} ou menos.
        </p>
      )}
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
              {vendus && <th className="num">No Vendus</th>}
              {vendus && <th className="num">Reservado</th>}
              <th className="num">{vendus ? "Disponível" : "Stock"}</th>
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
                <td className="bo-muted">{vendus ? r.ref : (r.sku ?? "—")}</td>
                {vendus && (
                  <td className="num">
                    {r.vendusError ? (
                      <span className="bo-badge bad" title={r.vendusError}>
                        sem ligação
                      </span>
                    ) : (
                      (r.vendusStock ?? "—")
                    )}
                  </td>
                )}
                {vendus && <td className="num bo-muted">{r.vendusStock != null && !r.vendusError ? r.vendusStock - r.stock || "—" : "—"}</td>}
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
                <td className="bo-muted" colSpan={vendus ? 6 : 4}>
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
