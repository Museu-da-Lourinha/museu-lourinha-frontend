import Link from "next/link";
import type { stockHistory } from "@/lib/backoffice/shop-queries";
import { dateTime } from "@/lib/backoffice/format";
import { REASON_LABEL } from "@/lib/shop/catalog";

type Moves = Awaited<ReturnType<typeof stockHistory>>;

/** Histórico de movimentos de stock (de um produto ou de toda a loja). */
export function MovesTable({
  moves,
  showProduct,
}: {
  moves: Moves;
  showProduct?: boolean;
}) {
  return (
    <div className="bo-scroll">
      <table className="bo-table">
        <thead>
          <tr>
            <th>Quando</th>
            {showProduct && <th>Produto</th>}
            <th>Motivo</th>
            <th className="num">Mov.</th>
            <th className="num">Fica</th>
            <th>Nota</th>
            <th>Quem</th>
          </tr>
        </thead>
        <tbody>
          {moves.map(({ m, product, variant }) => (
            <tr key={m.id}>
              <td className="bo-muted">{dateTime(m.createdAt)}</td>
              {showProduct && (
                <td>
                  <Link href={`/backoffice/loja/produtos/${m.productId}`}>
                    {product}
                  </Link>
                </td>
              )}
              <td>
                {REASON_LABEL[m.reason] ?? m.reason}
                {variant && <span className="bo-muted"> · {variant}</span>}
              </td>
              <td className="num">{m.delta > 0 ? `+${m.delta}` : m.delta}</td>
              <td className="num">{m.after}</td>
              <td className="bo-muted">{m.note ?? ""}</td>
              <td className="bo-muted">{m.userEmail ?? ""}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
