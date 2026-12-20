import Link from "next/link";
import { syncStockIfStale } from "@/lib/shop/vendus-stock.server";
import { requirePerm } from "@/lib/auth/session";
import { posInvoicingEnabled, posShopOptions, posTicketOptions } from "@/lib/caixa/sales.server";
import { openTill } from "@/lib/caixa/till.server";
import { dateTime } from "@/lib/backoffice/format";
import { PosTerminal } from "@/components/backoffice/caixa/PosTerminal";
import { TillOpenForm } from "@/components/backoffice/caixa/TillForms";

export const metadata = { title: "Caixa" };
export const dynamic = "force-dynamic";

export default async function CaixaPage() {
  await requirePerm("caixa.vender");
  const till = await openTill();
  if (!till)
    return (
      <>
        <div className="bo-title-row">
          <h1 className="bo-h1">Caixa</h1>
          <Link className="bo-btn-sm" href="/backoffice/caixa/vendas">
            Vendas de hoje
          </Link>
        </div>
        <p className="bo-sub">A caixa está fechada. Abra a caixa com o fundo inicial para começar a vender.</p>
        <div className="bo-section">
          <TillOpenForm />
        </div>
      </>
    );
  // Stock vindo do Vendus: na caixa quer-se recente (2 min).
  await syncStockIfStale(2);
  const [ticketOptions, shopOptions] = await Promise.all([posTicketOptions(), posShopOptions()]);
  return (
    <>
      <div className="bo-title-row">
        <h1 className="bo-h1">Caixa</h1>
        <div className="bo-row-actions">
          <Link className="bo-btn-sm" href="/backoffice/caixa/vendas">
            Vendas de hoje
          </Link>
          <Link className="bo-btn-sm" href={`/backoffice/caixa/sessoes/${till.id}`}>
            Fechar caixa
          </Link>
        </div>
      </div>
      <p className="bo-sub">
        Caixa n.º {till.number} aberta {dateTime(till.openedAt)} por {till.openedBy}. A fatura é emitida no Vendus.
      </p>
      <PosTerminal invoicing={posInvoicingEnabled()} shopOptions={shopOptions} ticketOptions={ticketOptions} />
    </>
  );
}
