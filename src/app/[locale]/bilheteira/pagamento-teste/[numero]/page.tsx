import { notFound, redirect } from "next/navigation";
import { NOINDEX } from "@/lib/seo";
import { afterOrderPaid, markPaid } from "@/lib/bilheteira/orders.server";
import { mockPaymentsEnabled } from "@/lib/bilheteira/payments";
import { siteUrl } from "@/lib/bilheteira/site-url";
import { formatPrice } from "@/lib/bilheteira/catalog";
import { afterQuotaPaid, isQuotaPayment, markQuotaPaid } from "@/lib/socios/payments.server";
import { afterShopOrderPaid, isShopPayment, markShopPaid } from "@/lib/shop/orders.server";

type Props = {
  params: Promise<{ locale: string; numero: string }>;
  searchParams: Promise<{ ok?: string; cancel?: string; amount?: string }>;
};

export const dynamic = "force-dynamic";

/** Só deixa voltar para o próprio site. */
function sameSite(u: string): string {
  // Compara a origem exata (um simples startsWith aceitaria http://localhost.evil.com).
  try {
    return new URL(u).origin === new URL(siteUrl()).origin ? u : "/";
  } catch {
    return "/";
  }
}
export const metadata = NOINDEX;

/**
 * Página de pagamento FALSA (local com PAYMENT_PROVIDER=mock, ou no site "experimento"; nunca em produção): faz de
 * ifthenpay para se poder testar o circuito todo sem chaves. "Pagar" chama o
 * mesmo código que o callback real.
 */
export default async function PagamentoTestePage({ params, searchParams }: Props) {
  if (!mockPaymentsEnabled()) notFound();
  const { locale, numero } = await params;
  const { ok = "/", cancel = "/", amount = "0" } = await searchParams;
  const okUrl = sameSite(ok);

  async function pay(formData: FormData) {
    "use server";
    if (!mockPaymentsEnabled()) return;
    if (isQuotaPayment(Number(numero))) {
      const q = await markQuotaPaid({ orderNumber: Number(numero), amountCents: Number(amount), method: String(formData.get("method")), paidAtRaw: null }, "mock");
      await afterQuotaPaid(q);
      redirect(okUrl);
    }
    if (isShopPayment(Number(numero))) {
      const sp = await markShopPaid({ orderNumber: Number(numero), amountCents: Number(amount), method: String(formData.get("method")), paidAtRaw: null }, "mock");
      if (sp.outcome === "paid" && sp.orderId) await afterShopOrderPaid(sp.orderId);
      redirect(okUrl);
    }
    const r = await markPaid(
      { orderNumber: Number(numero), amountCents: Number(amount), method: String(formData.get("method")), paidAtRaw: null },
      "mock",
    );
    if (r.outcome === "paid" && r.orderId) await afterOrderPaid(r.orderId);
    redirect(okUrl);
  }

  return (
    <section className="sec">
      <div className="container" style={{ maxWidth: 560 }}>
        <div className="bk">
          <div className="bk-head">
            <span className="eyebrow">Teste · não é a ifthenpay</span>
            <h3>Pagamento simulado #{numero}</h3>
          </div>
          <div className="bk-body">
            <div className="bk-total">
              <span>Total</span>
              <strong>{formatPrice(Number(amount), locale)}</strong>
            </div>
            <form action={pay}>
              {["MBWAY", "MB", "CCARD"].map((m) => (
                <button key={m} className="btn btn-az bk-submit" name="method" type="submit" value={m}>
                  Pagar com {m}
                </button>
              ))}
            </form>
            <a className="btn btn-ol bk-submit" href={sameSite(cancel)}>
              Cancelar
            </a>
          </div>
        </div>
      </div>
    </section>
  );
}
