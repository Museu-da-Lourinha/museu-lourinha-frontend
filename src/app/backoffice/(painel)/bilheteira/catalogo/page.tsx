import Link from "next/link";
import { requirePerm } from "@/lib/auth/session";
import { loadCatalog } from "@/lib/bilheteira/catalog.server";
import { formatDuration, fromPrice } from "@/lib/bilheteira/catalog";
import { sessionLabel } from "@/lib/bilheteira/availability";
import { eur } from "@/lib/backoffice/format";
import { EditLink } from "@/components/backoffice/EditLink";

export const metadata = { title: "Catálogo" };

const DAY = ["Dom", "Seg", "Ter", "Qua", "Qui", "Sex", "Sáb"];

export default async function CatalogoPage() {
  await requirePerm("bilheteira.catalogo");
  const all = await loadCatalog();
  return (
    <>
      <h1 className="bo-h1">Catálogo</h1>
      <p className="bo-sub">
        Visitas, bilhetes, preços, horários e lotação. As alterações aparecem logo no site; as encomendas já feitas mantêm os preços com que
        foram pagas.
      </p>
      <p style={{ marginBottom: 16 }}>
        <Link className="btn btn-az" href="/backoffice/bilheteira/catalogo/nova">
          Nova visita
        </Link>
      </p>
      {(["publico", "escolas"] as const).map((g) => (
        <div key={g} className="bo-section bo-scroll">
          <h2 className="bo-h2">{g === "publico" ? "Público em geral" : "Escolas"}</h2>
          <table className="bo-table">
            <thead>
              <tr>
                <th>Visita</th>
                <th>Estado</th>
                <th>Dias</th>
                <th>Horários</th>
                <th className="num">Lotação</th>
                <th className="num">Desde</th>
                <th className="num">Bilhetes</th>
                <th className="bo-act">
                  <span className="sr-only">Ações</span>
                </th>
              </tr>
            </thead>
            <tbody>
              {all
                .filter((p) => p.group === g)
                .map((p) => (
                  <tr key={p.slug}>
                    <td>
                      <Link href={`/backoffice/bilheteira/catalogo/${p.slug}`}>{p.name.pt}</Link>
                      {p.duration && <div className="bo-muted">{formatDuration(p.duration, "pt")}</div>}
                    </td>
                    <td>
                      <span className={`bo-badge ${p.active ? "ok" : "mute"}`}>{p.active ? "À venda" : "Oculta"}</span>
                    </td>
                    <td>{[1, 2, 3, 4, 5, 6, 0].filter((d) => p.weekdays.includes(d)).map((d) => DAY[d]).join(" ")}</td>
                    <td>{p.sessions.map((s) => sessionLabel(s, "pt")).join(" · ")}</td>
                    <td className="num">{p.capacity ?? "—"}</td>
                    <td className="num">{eur(fromPrice({ ...p, tickets: p.tickets.filter((t) => t.active !== false) }))}</td>
                    <td className="num">{p.tickets.filter((t) => t.active !== false).length}</td>
                    <td className="bo-act">
                      <EditLink href={`/backoffice/bilheteira/catalogo/${p.slug}`} label={p.name.pt} />
                    </td>
                  </tr>
                ))}
            </tbody>
          </table>
        </div>
      ))}
    </>
  );
}
