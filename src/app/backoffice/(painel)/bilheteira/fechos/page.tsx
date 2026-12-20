import { requirePerm } from "@/lib/auth/session";
import { closuresBetween, loadCatalog } from "@/lib/bilheteira/catalog.server";
import { addDays, lisbonToday } from "@/lib/bilheteira/availability";
import { deleteClosure } from "@/lib/backoffice/catalog-actions";
import { dateLong } from "@/lib/backoffice/format";
import { ClosureForm } from "@/components/backoffice/ClosureForm";

export const metadata = { title: "Datas fechadas" };

export default async function FechosPage() {
  await requirePerm("bilheteira.fechos");
  const today = lisbonToday().date;
  const [list, catalog] = await Promise.all([closuresBetween(today, addDays(today, 400)), loadCatalog()]);
  const name = (slug: string | null) => (slug ? (catalog.find((p) => p.slug === slug)?.name.pt ?? slug) : "Todas as visitas");
  return (
    <>
      <h1 className="bo-h1">Datas fechadas</h1>
      <p className="bo-sub">
        Dias ou sessões em que não se vendem bilhetes, além dos feriados fixos (1 jan, 1 mai, 25 dez, Páscoa) e dos dias da semana de cada
        visita. Não cancela encomendas já pagas: veja-as em Sessões.
      </p>
      <div className="bo-section">
        <h2 className="bo-h2">Fechar datas</h2>
        <ClosureForm products={catalog.map((p) => ({ slug: p.slug, name: p.name.pt }))} />
      </div>
      <div className="bo-section bo-scroll">
        <h2 className="bo-h2">Próximas</h2>
        <table className="bo-table">
          <thead>
            <tr>
              <th>Data</th>
              <th>Visita</th>
              <th>Sessão</th>
              <th>Motivo</th>
              <th />
            </tr>
          </thead>
          <tbody>
            {list.map((c) => (
              <tr key={c.id}>
                <td>{dateLong(c.date)}</td>
                <td>{name(c.productSlug)}</td>
                <td>{c.sessionStart ?? "Dia todo"}</td>
                <td>{c.reason ?? "—"}</td>
                <td className="num">
                  <form action={deleteClosure.bind(null, c.id)}>
                    <button className="bo-btn-sm bad" type="submit">
                      Reabrir
                    </button>
                  </form>
                </td>
              </tr>
            ))}
            {!list.length && (
              <tr>
                <td className="bo-muted" colSpan={5}>
                  Nenhuma data fechada.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </>
  );
}
