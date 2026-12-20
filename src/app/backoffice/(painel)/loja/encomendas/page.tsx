import Link from "next/link";
import { and, desc, eq, ilike, or, sql, type SQL } from "drizzle-orm";
import { requirePerm } from "@/lib/auth/session";
import { getDb } from "@/lib/db";
import { shopOrders } from "@/lib/db/schema";
import { METHOD, STATUS, dateTime, eur } from "@/lib/backoffice/format";
import { FULFILLMENT } from "@/lib/backoffice/shop-format";
import { Select } from "@/components/backoffice/Select";

export const metadata = { title: "Loja · Encomendas" };

const PAGE = 50;
type Props = { searchParams: Promise<{ q?: string; estado?: string; prep?: string; p?: string }> };

export default async function LojaEncomendasPage({ searchParams }: Props) {
  await requirePerm("loja.encomendas");
  const sp = await searchParams;
  const page = Math.max(1, Number(sp.p) || 1);
  const where: SQL[] = [];
  const q = sp.q?.trim().slice(0, 100);
  if (q) {
    const like = `%${q.replace(/[%_]/g, "")}%`;
    where.push(
      or(
        ilike(shopOrders.buyerName, like),
        ilike(shopOrders.buyerEmail, like),
        ilike(shopOrders.buyerNif, like),
        ilike(shopOrders.trackingCode, like),
        sql`${shopOrders.number}::text = ${q.replace(/\D/g, "") || "-"}`,
      )!,
    );
  }
  // Por omissão mostra as que estão por tratar (pagas e ainda não entregues/enviadas).
  const estado = sp.estado ?? "paid";
  if (estado && estado in STATUS) where.push(eq(shopOrders.status, estado as "paid"));
  const prep = sp.prep ?? (sp.estado === undefined ? "por-tratar" : "");
  if (prep === "por-tratar") where.push(sql`${shopOrders.fulfillment} in ('novo','preparado')`);
  else if (prep && prep in FULFILLMENT) where.push(eq(shopOrders.fulfillment, prep as "novo"));

  const rows = await getDb()
    .select()
    .from(shopOrders)
    .where(where.length ? and(...where) : undefined)
    .orderBy(desc(shopOrders.createdAt))
    .limit(PAGE + 1)
    .offset((page - 1) * PAGE);
  const hasMore = rows.length > PAGE;
  const qs = (p: number) => {
    const u = new URLSearchParams();
    if (sp.q) u.set("q", sp.q);
    u.set("estado", estado);
    u.set("prep", prep);
    u.set("p", String(p));
    return `?${u}`;
  };

  return (
    <>
      <h1 className="bo-h1">Encomendas da loja</h1>
      <p className="bo-sub">Compras feitas na loja online. Por omissão, só as pagas que ainda falta preparar ou enviar.</p>
      <form className="bo-filters">
        <label style={{ flex: "1 1 260px" }}>
          Pesquisa
          <input defaultValue={sp.q} name="q" placeholder="500000012, Ana, ana@…, NIF, código CTT" type="search" />
        </label>
        <label>
          Estado
          <Select name="estado" defaultValue={estado} options={[{ value: "", label: "Todos" }, ...Object.entries(STATUS).map(([k, v]) => ({ value: k, label: v.label }))]} />
        </label>
        <label>
          Preparação
          <Select
            name="prep"
            defaultValue={prep}
            options={[{ value: "", label: "Todas" }, { value: "por-tratar", label: "Por tratar" }, ...Object.entries(FULFILLMENT).map(([k, v]) => ({ value: k, label: v.label }))]}
          />
        </label>
        <button className="btn btn-az" type="submit">
          Filtrar
        </button>
      </form>

      <div className="bo-section bo-scroll">
        <table className="bo-table">
          <thead>
            <tr>
              <th>N.º</th>
              <th>Estado</th>
              <th>Preparação</th>
              <th>Entrega</th>
              <th>Comprador</th>
              <th className="num">Total</th>
              <th>Pagamento</th>
              <th>Fatura</th>
              <th>Criada</th>
            </tr>
          </thead>
          <tbody>
            {rows.slice(0, PAGE).map((o) => (
              <tr key={o.id}>
                <td>
                  <Link href={`/backoffice/loja/encomendas/${o.id}`}>#{o.number}</Link>
                </td>
                <td>
                  <span className={`bo-badge ${STATUS[o.status].tone}`}>{STATUS[o.status].label}</span>
                  {o.needsAttention && <span className="bo-badge warn"> ! </span>}
                </td>
                <td>{o.status === "paid" ? <span className={`bo-badge ${FULFILLMENT[o.fulfillment].tone}`}>{FULFILLMENT[o.fulfillment].label}</span> : "—"}</td>
                <td>
                  {o.delivery === "envio" ? `CTT · ${o.shipZoneName ?? "—"}` : "Levantamento"}
                  {o.delivery === "envio" && o.shipCity && <div className="bo-muted">{o.shipCity}</div>}
                </td>
                <td>
                  {o.buyerName}
                  <div className="bo-muted">{o.buyerEmail}</div>
                </td>
                <td className="num">{eur(o.totalCents)}</td>
                <td>{o.paymentMethod ? (METHOD[o.paymentMethod] ?? o.paymentMethod) : "—"}</td>
                <td>{o.invoiceRef ?? "—"}</td>
                <td className="bo-muted">{dateTime(o.createdAt)}</td>
              </tr>
            ))}
            {!rows.length && (
              <tr>
                <td className="bo-muted" colSpan={9}>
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
