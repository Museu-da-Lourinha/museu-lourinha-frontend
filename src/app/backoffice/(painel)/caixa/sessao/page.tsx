import { redirect } from "next/navigation";
import Link from "next/link";
import { requirePerm } from "@/lib/auth/session";
import { openTill, recentTills } from "@/lib/caixa/till.server";
import { TillOpenForm } from "@/components/backoffice/caixa/TillForms";

export const metadata = { title: "Abertura e fecho de caixa" };
export const dynamic = "force-dynamic";

/** Caixa aberta → a sua página; fechada → abrir com o fundo inicial. */
export default async function SessaoPage() {
  await requirePerm("caixa.sessao");
  const open = await openTill();
  if (open) redirect(`/backoffice/caixa/sessoes/${open.id}`);
  const [last] = await recentTills(1);
  return (
    <>
      <div className="bo-title-row">
        <h1 className="bo-h1">Abertura de caixa</h1>
        <Link className="bo-btn-sm" href="/backoffice/caixa/sessoes">
          Histórico
        </Link>
      </div>
      <p className="bo-sub">A caixa está fechada. Conte o numerário na gaveta e abra a caixa para começar a vender.</p>
      <div className="bo-section">
        <TillOpenForm suggestedFloat={null} />
        {last?.countedCents != null && (
          <p className="bo-muted" style={{ marginTop: 10 }}>
            No último fecho (caixa n.º {last.number}) ficaram contados {(last.countedCents / 100).toFixed(2).replace(".", ",")} €.
          </p>
        )}
      </div>
    </>
  );
}
