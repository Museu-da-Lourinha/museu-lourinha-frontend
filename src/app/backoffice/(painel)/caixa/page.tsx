import Link from "next/link";
import { requireStaff } from "@/lib/auth/session";
import { posInvoicingEnabled, posShopOptions, posTicketOptions } from "@/lib/caixa/sales.server";
import { PosTerminal } from "@/components/backoffice/caixa/PosTerminal";

export const metadata = { title: "Caixa" };
export const dynamic = "force-dynamic";

export default async function CaixaPage() {
  await requireStaff();
  const [ticketOptions, shopOptions] = await Promise.all([posTicketOptions(), posShopOptions()]);
  return (
    <>
      <div className="bo-title-row">
        <h1 className="bo-h1">Caixa</h1>
        <Link className="bo-btn-sm" href="/backoffice/caixa/vendas">
          Vendas de hoje
        </Link>
      </div>
      <p className="bo-sub">Venda de bilhetes e produtos da loja na receção. A fatura é emitida no Vendus.</p>
      <PosTerminal invoicing={posInvoicingEnabled()} shopOptions={shopOptions} ticketOptions={ticketOptions} />
    </>
  );
}
