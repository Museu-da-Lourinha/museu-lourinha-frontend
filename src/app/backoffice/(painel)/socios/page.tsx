import Link from "next/link";
import { and, asc, desc, eq, ilike, or, sql, type SQL } from "drizzle-orm";
import { requirePerm } from "@/lib/auth/session";
import { getDb } from "@/lib/db";
import { members } from "@/lib/db/schema";
import { dateLong } from "@/lib/backoffice/format";
import { EditLink } from "@/components/backoffice/EditLink";
import { MEMBER_STATUS_LABEL, TIER_LABEL, currentYear } from "@/lib/socios/tiers";

export const metadata = { title: "Sócios" };

const TONE = { ativo: "ok", pendente: "warn", inativo: "mute" } as const;

type Props = { searchParams: Promise<{ ver?: string; q?: string }> };

/** Lista de sócios (Guardiões), com o estado da quota do ano corrente. */
export default async function SociosPage({ searchParams }: Props) {
  await requirePerm("socios.lista");
  const sp = await searchParams;
  const year = currentYear();
  const TABS = [
    ["ativos", "Ativos"],
    ["em-falta", `Quota ${year} em falta`],
    ["pendentes", "Inscrições por concluir"],
    ["inativos", "Inativos"],
    ["todos", "Todos"],
  ] as const;
  const tab = TABS.some(([k]) => k === sp.ver) ? sp.ver! : "ativos";
  const q = (sp.q ?? "").trim();
  const db = getDb();

  // Nomes qualificados à mão: dentro do exists o drizzle não põe o nome da tabela e "id" ficaria ambíguo.
  const paid = sql<boolean>`exists (select 1 from member_quotas mq where mq.member_id = "members"."id" and mq.year = ${year} and mq.status = 'paga')`;
  const where: (SQL | undefined)[] = [];
  if (tab === "ativos") where.push(eq(members.status, "ativo"));
  if (tab === "em-falta") where.push(eq(members.status, "ativo"), sql`not ${paid}`);
  if (tab === "pendentes") where.push(eq(members.status, "pendente"));
  if (tab === "inativos") where.push(eq(members.status, "inativo"));
  if (q) {
    const like = `%${q.replace(/[%_]/g, "")}%`;
    where.push(
      or(ilike(members.name, like), ilike(members.email, like), ilike(members.phone, like), ilike(members.nif, like), /^\d+$/.test(q) ? eq(members.number, Number(q)) : undefined),
    );
  }

  const [rows, [k]] = await Promise.all([
    db
      .select({ m: members, paid })
      .from(members)
      .where(and(...where))
      .orderBy(tab === "pendentes" ? desc(members.createdAt) : sql`${members.number} asc nulls last`, asc(members.name))
      .limit(500),
    db
      .select({
        ativos: sql<number>`count(*) filter (where ${members.status} = 'ativo')::int`,
        pagas: sql<number>`count(*) filter (where ${members.status} = 'ativo' and ${paid})::int`,
        pendentes: sql<number>`count(*) filter (where ${members.status} = 'pendente')::int`,
      })
      .from(members),
  ]);

  return (
    <>
      <div className="bo-title-row">
        <div>
          <h1 className="bo-h1">Sócios</h1>
          <p className="bo-sub">Guardiões do Museu. As quotas são por ano civil; quem se inscreve no site paga online e fica ativo com o pagamento.</p>
        </div>
        <Link className="btn btn-az" href="/backoffice/socios/novo">
          + Novo sócio
        </Link>
      </div>

      <div className="bo-kpis">
        <div className="bo-kpi">
          <span>Sócios ativos</span>
          <strong>{k.ativos}</strong>
        </div>
        <div className="bo-kpi">
          <span>Quota {year} paga</span>
          <strong>{k.pagas}</strong>
        </div>
        <div className="bo-kpi">
          <span>Quota {year} em falta</span>
          <strong>{k.ativos - k.pagas}</strong>
        </div>
        <div className="bo-kpi">
          <span>Inscrições por concluir</span>
          <strong>{k.pendentes}</strong>
        </div>
      </div>

      <div className="bo-filters">
        <nav className="bo-tabs" aria-label="Ver">
          {TABS.map(([key, l]) => (
            <Link key={key} href={`?ver=${key}${q ? `&q=${encodeURIComponent(q)}` : ""}`} className={`bo-btn-sm${tab === key ? " on" : ""}`} aria-current={tab === key ? "page" : undefined}>
              {l}
            </Link>
          ))}
        </nav>
        <form className="bo-search">
          <input type="hidden" name="ver" value={tab} />
          <input aria-label="Pesquisar" defaultValue={q} name="q" placeholder="Nome, n.º, email, telefone ou NIF" type="search" />
          <button className="bo-btn-sm" type="submit">
            Pesquisar
          </button>
        </form>
      </div>

      <div className="bo-section bo-scroll">
        <table className="bo-table">
          <thead>
            <tr>
              <th className="num">N.º</th>
              <th>Nome</th>
              <th>Modalidade</th>
              <th>Estado</th>
              <th>Quota {year}</th>
              <th>Sócio desde</th>
              <th className="bo-act">
                <span className="sr-only">Ações</span>
              </th>
            </tr>
          </thead>
          <tbody>
            {rows.map(({ m, paid }) => (
              <tr key={m.id}>
                <td className="num">{m.number ?? "—"}</td>
                <td>
                  <Link href={`/backoffice/socios/${m.id}`}>{m.name}</Link>
                  <div className="bo-muted">{m.email ?? "sem email"}</div>
                </td>
                <td>{TIER_LABEL[m.tier]}</td>
                <td>
                  <span className={`bo-badge ${TONE[m.status]}`}>{MEMBER_STATUS_LABEL[m.status]}</span>
                </td>
                <td>{m.status === "inativo" ? <span className="bo-muted">—</span> : paid ? <span className="bo-badge ok">Paga</span> : <span className="bo-badge warn">Em falta</span>}</td>
                <td className="bo-muted">{m.joinedOn ? dateLong(m.joinedOn) : "—"}</td>
                <td className="bo-act">
                  <EditLink href={`/backoffice/socios/${m.id}`} label={m.name} />
                </td>
              </tr>
            ))}
            {!rows.length && (
              <tr>
                <td className="bo-muted" colSpan={7}>
                  {q ? "Nenhum sócio encontrado." : "Ainda não há sócios nesta lista."}
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </>
  );
}
