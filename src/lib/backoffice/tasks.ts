import { and, count, eq, lt, lte, notExists, sql } from "drizzle-orm";
import { getDb } from "@/lib/db";
import { memberQuotas, members, schoolPrebookings, schoolVisits } from "@/lib/db/schema";
import { addDays, lisbonToday } from "@/lib/bilheteira/availability";
import { currentYear } from "@/lib/socios/tiers";
import { stockRows } from "@/lib/backoffice/shop-queries";
import { LOW_STOCK } from "@/lib/shop/catalog";
import { SITE_V2 } from "@/lib/features";

/**
 * "Por fazer" do backoffice (sino de notificações e página inicial).
 * Calculado na hora a partir dos dados: não há tabela própria nem "marcar
 * como lido". Uma tarefa desaparece quando o trabalho fica feito.
 */
export type Task = {
  key: string;
  count: number;
  title: string;
  /** Pormenor opcional (ex.: quantas são urgentes). */
  detail?: string;
  href: string;
  /** Urgente: algo com data a chegar ou já passada. */
  urgent?: boolean;
};

const plural = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`;

/** Tarefas pendentes, só das áreas a que a pessoa tem acesso. */
export async function pendingTasks(can: (perm: string) => boolean): Promise<Task[]> {
  const db = getDb();
  const today = lisbonToday().date;
  const in7 = addDays(today, 7);
  const year = currentYear();
  const twoDaysAgo = new Date(Date.now() - 2 * 864e5);

  const n = (rows: { n: number }[]) => Number(rows[0]?.n ?? 0);

  const [visits, visitsSoon, pre, prePast, joins, unpaid, stock] = await Promise.all([
    db.select({ n: count() }).from(schoolVisits).where(eq(schoolVisits.status, "pendente")).then(n),
    db
      .select({ n: count() })
      .from(schoolVisits)
      .where(and(eq(schoolVisits.status, "pendente"), lte(schoolVisits.visitDate, in7)))
      .then(n),
    db.select({ n: count() }).from(schoolPrebookings).where(eq(schoolPrebookings.status, "enviada")).then(n),
    db
      .select({ n: count() })
      .from(schoolPrebookings)
      .where(and(eq(schoolPrebookings.status, "enviada"), lt(schoolPrebookings.visitDate, today)))
      .then(n),
    // Inscrições online sem pagamento há mais de 2 dias (as recentes ainda podem ser pagas).
    db
      .select({ n: count() })
      .from(members)
      .where(and(eq(members.status, "pendente"), lt(members.createdAt, twoDaysAgo)))
      .then(n),
    db
      .select({ n: count() })
      .from(members)
      .where(
        and(
          eq(members.status, "ativo"),
          notExists(
            db
              .select({ x: sql`1` })
              .from(memberQuotas)
              .where(and(eq(memberQuotas.memberId, members.id), eq(memberQuotas.year, year), eq(memberQuotas.status, "paga"))),
          ),
        ),
      )
      .then(n),
    SITE_V2 && can("loja.stock")
      ? stockRows().then((rows) => rows.filter((r) => r.status === "published" && r.active && r.stock <= LOW_STOCK))
      : Promise.resolve([]),
  ]);

  const tasks: Task[] = [];
  if (visits && can("visitas"))
    tasks.push({
      key: "visitas",
      count: visits,
      title: plural(visits, "pedido de visita escolar por confirmar", "pedidos de visita escolar por confirmar"),
      detail: visitsSoon
        ? visitsSoon === 1
          ? "1 é para os próximos 7 dias ou já passou"
          : `${visitsSoon} são para os próximos 7 dias ou já passaram`
        : undefined,
      href: "/backoffice/visitas-escolares?ver=pendentes",
      urgent: visitsSoon > 0,
    });
  if (pre && can("visitas"))
    tasks.push({
      key: "pre-reservas",
      count: pre,
      title: plural(pre, "pré-reserva à espera do formulário da escola", "pré-reservas à espera do formulário da escola"),
      detail: prePast
        ? `${prePast} ${prePast === 1 ? "já tem" : "já têm"} a data passada: cancelar ou reenviar`
        : undefined,
      href: "/backoffice/visitas-escolares?ver=pendentes",
      urgent: prePast > 0,
    });
  if (joins && SITE_V2 && can("socios.lista"))
    tasks.push({
      key: "inscricoes",
      count: joins,
      title: plural(joins, "inscrição de sócio por concluir", "inscrições de sócio por concluir"),
      detail: "Inscreveram-se no site mas não pagaram a 1.ª quota",
      href: "/backoffice/socios?ver=pendentes",
    });
  if (unpaid && SITE_V2 && can("socios.quotas"))
    tasks.push({
      key: "quotas",
      count: unpaid,
      title: plural(unpaid, `sócio com a quota de ${year} em falta`, `sócios com a quota de ${year} em falta`),
      detail: "Enviar lembrete por email ou WhatsApp",
      href: "/backoffice/socios/quotas",
    });
  if (stock.length) {
    const out = stock.filter((r) => r.stock <= 0).length;
    tasks.push({
      key: "stock",
      count: stock.length,
      title: plural(stock.length, "produto da loja com stock baixo", "produtos da loja com stock baixo"),
      detail: out ? plural(out, "esgotado", "esgotados") : undefined,
      href: "/backoffice/loja/stock?baixo=1",
      urgent: out > 0,
    });
  }
  return tasks;
}
