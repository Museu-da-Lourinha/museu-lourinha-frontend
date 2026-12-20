import Link from "next/link";
import { desc } from "drizzle-orm";
import { requirePerm } from "@/lib/auth/session";
import { getDb } from "@/lib/db";
import { siteHighlights } from "@/lib/db/schema";
import { activeHighlight } from "@/lib/site/highlights";
import { dateLong, dateTime } from "@/lib/backoffice/format";
import { EditLink } from "@/components/backoffice/EditLink";

export const metadata = { title: "Destaques" };

export default async function DestaquesPage() {
  await requirePerm("site.destaques");
  const [list, active] = await Promise.all([
    getDb().select().from(siteHighlights).orderBy(desc(siteHighlights.updatedAt)),
    activeHighlight("pt"),
  ]);
  return (
    <>
      <h1 className="bo-h1">Destaques</h1>
      <p className="bo-sub">
        Pop-up da página inicial. Aparece o destaque ligado e dentro das datas; havendo vários, o editado mais recentemente.
      </p>
      <p className={`bo-msg ${active ? "ok" : "warn"}`} style={{ marginBottom: 16 }}>
        {active ? (
          <>
            Agora no site: <strong>{active.title}</strong>
          </>
        ) : (
          "Neste momento não aparece nenhum destaque no site."
        )}
      </p>
      <p style={{ marginBottom: 16 }}>
        <Link className="btn btn-az" href="/backoffice/site/destaques/novo">
          Novo destaque
        </Link>
      </p>
      <div className="bo-section bo-scroll">
        <table className="bo-table">
          <thead>
            <tr>
              <th>Título</th>
              <th>Estado</th>
              <th>Datas</th>
              <th>Editado</th>
              <th className="bo-act">
                <span className="sr-only">Ações</span>
              </th>
            </tr>
          </thead>
          <tbody>
            {list.map((h) => (
              <tr key={h.id}>
                <td>
                  <Link href={`/backoffice/site/destaques/${h.id}`}>{h.titlePt}</Link>
                </td>
                <td>
                  <span className={`bo-badge ${h.id === active?.id ? "ok" : h.enabled ? "warn" : "mute"}`}>
                    {h.id === active?.id ? "No site" : h.enabled ? "Ligado (fora de datas ou substituído)" : "Desligado"}
                  </span>
                </td>
                <td>
                  {h.startsOn ? dateLong(h.startsOn) : "—"} → {h.endsOn ? dateLong(h.endsOn) : "—"}
                </td>
                <td className="bo-muted">{dateTime(h.updatedAt)}</td>
                <td className="bo-act">
                  <EditLink href={`/backoffice/site/destaques/${h.id}`} label={h.titlePt} />
                </td>
              </tr>
            ))}
            {!list.length && (
              <tr>
                <td className="bo-muted" colSpan={5}>
                  Ainda não há destaques.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </>
  );
}
