import { requireStaff } from "@/lib/auth/session";
import Link from "next/link";
import { listOrders } from "@/lib/backoffice/queries";
import { METHOD, STATUS, dateLong, dateTime, eur } from "@/lib/backoffice/format";
import { addDays, lisbonToday } from "@/lib/bilheteira/availability";

export const metadata = { title: "Encomendas" };

type Props = { searchParams: Promise<{ q?: string; estado?: string; visita?: string; p?: string }> };

export default async function EncomendasPage({ searchParams }: Props) {
  await requireStaff();
  const sp = await searchParams;
  const { rows, hasMore, page } = await listOrders({ q: sp.q, status: sp.estado, visit: sp.visita, page: Number(sp.p) || 1 });
  const qs = (p: number) => {
    const u = new URLSearchParams();
    if (sp.q) u.set("q", sp.q);
    if (sp.estado) u.set("estado", sp.estado);
    if (sp.visita) u.set("visita", sp.visita);
    u.set("p", String(p));
    return `?${u}`;
  };
  const today = lisbonToday().date;

  return (
    <>
      <h1 className="bo-h1">Encomendas</h1>
      <p className="bo-sub">Pesquise por n.º de encomenda, nome, email ou NIF.</p>
      <form className="bo-filters">
        <label style={{ flex: "1 1 260px" }}>
          Pesquisa
          <input defaultValue={sp.q} name="q" placeholder="100023, Ana, ana@…, 123456789" type="search" />
        </label>
        <label>
          Estado
          <select defaultValue={sp.estado ?? ""} name="estado">
            <option value="">Todos</option>
            {Object.entries(STATUS).map(([k, v]) => (
              <option key={k} value={k}>
                {v.label}
              </option>
            ))}
          </select>
        </label>
        <label>
          Data da visita
          <input defaultValue={sp.visita} name="visita" type="date" />
        </label>
        <button className="btn btn-az" type="submit">
          Filtrar
        </button>
        <a className="bo-btn-sm" href={`/api/backoffice/bilheteira/encomendas.csv?de=${addDays(today, -30)}&ate=${addDays(today, 60)}`}>
          Exportar CSV
        </a>
      </form>

      <div className="bo-section bo-scroll">
        <table className="bo-table">
          <thead>
            <tr>
              <th>N.º</th>
              <th>Estado</th>
              <th>Visita</th>
              <th>Data · hora</th>
              <th>Comprador</th>
              <th className="num">Pessoas</th>
              <th className="num">Total</th>
              <th>Pagamento</th>
              <th>Fatura</th>
              <th>Criada</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((o) => (
              <tr key={o.id}>
                <td>
                  <Link href={`/backoffice/bilheteira/encomendas/${o.id}`}>#{o.number}</Link>
                </td>
                <td>
                  <span className={`bo-badge ${STATUS[o.status].tone}`}>{STATUS[o.status].label}</span>
                  {o.needsAttention && <span className="bo-badge warn"> ! </span>}
                </td>
                <td>{o.productName}</td>
                <td>
                  {dateLong(o.visitDate)} · {o.sessionStart}
                </td>
                <td>
                  {o.buyerName}
                  <div className="bo-muted">{o.buyerEmail}</div>
                </td>
                <td className="num">{o.seats}</td>
                <td className="num">{eur(o.totalCents)}</td>
                <td>{o.paymentMethod ? (METHOD[o.paymentMethod] ?? o.paymentMethod) : "—"}</td>
                <td>{o.invoiceRef ?? (o.status === "paid" && o.buyerNif ? <span className="bo-muted">NIF {o.buyerNif}</span> : "—")}</td>
                <td className="bo-muted">{dateTime(o.createdAt)}</td>
              </tr>
            ))}
            {!rows.length && (
              <tr>
                <td className="bo-muted" colSpan={10}>
                  Nenhuma encomenda encontrada.
                </td>
              </tr>
            )}
          </tbody>
        </table>
        <div className="bo-pager">
          {page > 1 && (
            <Link className="bo-btn-sm" href={qs(page - 1)}>
              ← Anteriores
            </Link>
          )}
          {hasMore && (
            <Link className="bo-btn-sm" href={qs(page + 1)}>
              Seguintes →
            </Link>
          )}
        </div>
      </div>
    </>
  );
}
