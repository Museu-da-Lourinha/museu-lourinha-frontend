/**
 * Dados de exemplo para ambientes de demonstração (preview): encomendas pagas,
 * pendentes e expiradas, entradas registadas, pedidos de visitas escolares e
 * datas fechadas. Pessoas e emails inventados (@example.com).
 *
 * NUNCA correr na base de dados de produção. Por segurança exige --sim e
 * recusa se a base de dados já tiver encomendas reais pagas. Só apaga e
 * recria os dados de exemplo (@example.com).
 *
 * Uso: npx tsx --env-file=<ficheiro com DATABASE_URL> --tsconfig tsconfig.json scripts/sample-data.ts --sim
 */
import { randomBytes } from "node:crypto";
import { and, count, eq, inArray, not, like } from "drizzle-orm";
import { getDb } from "@/lib/db";
import { closures, orders, orderLines, schoolNotes, schoolVisits, tickets } from "@/lib/db/schema";
import { loadCatalog } from "@/lib/bilheteira/catalog.server";
import { quote } from "@/lib/bilheteira/order";
import { markPaid } from "@/lib/bilheteira/orders.server";
import { addDays, lisbonToday } from "@/lib/bilheteira/availability";
import type { Product } from "@/data/bilheteira";

// Gerador previsível (os mesmos dados em cada execução).
let seed = 20261201;
const rnd = () => ((seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648);
const pick = <T,>(a: T[]) => a[Math.floor(rnd() * a.length)];
const int = (a: number, b: number) => a + Math.floor(rnd() * (b - a + 1));

const FIRST = ["Ana", "Beatriz", "Carla", "Daniela", "Inês", "Joana", "Mariana", "Rita", "Sofia", "Teresa", "André", "Bruno", "Diogo", "Filipe", "Hugo", "João", "Miguel", "Nuno", "Pedro", "Tiago", "Emma", "Lucas", "Chloé", "Jonas"];
const LAST = ["Almeida", "Carvalho", "Costa", "Ferreira", "Gomes", "Lopes", "Marques", "Martins", "Oliveira", "Pereira", "Ribeiro", "Rodrigues", "Santos", "Silva", "Sousa", "Teixeira", "Müller", "Dubois", "Smith"];
const METHODS = ["MBWAY", "MBWAY", "MBWAY", "CCARD", "CCARD", "MB"];
const slug = (s: string) => s.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().replace(/[^a-z]+/g, ".");

function person() {
  const name = `${pick(FIRST)} ${pick(LAST)}`;
  return { name, email: `${slug(name)}${int(1, 99)}@example.com`, nif: rnd() < 0.3 ? `2${String(int(10000000, 99999999))}` : undefined };
}

/** Datas com sessões para a visita (dia da semana permitido), entre from e to. */
function sessionDays(p: Product, from: string, to: string): string[] {
  const out: string[] = [];
  for (let d = from; d <= to; d = addDays(d, 1)) if (p.weekdays.includes(new Date(`${d}T12:00:00Z`).getUTCDay())) out.push(d);
  return out;
}

/** Bilhetes ao acaso: 1–3 tipos pagos; às vezes um gratuito (com bilhetes pagos). */
function quantities(p: Product): Record<string, number> {
  const paid = p.tickets.filter((t) => t.active !== false && t.priceCents > 0 && t.seats <= 5);
  const q: Record<string, number> = {};
  const n = int(1, Math.min(3, paid.length));
  for (let i = 0; i < n; i++) {
    const t = pick(paid);
    q[t.id] = Math.max(q[t.id] ?? 0, Math.max(t.minQty, t.seats > 1 ? 1 : int(1, 3)));
  }
  const free = p.tickets.find((t) => t.active !== false && t.priceCents === 0);
  if (free && rnd() < 0.15) q[free.id] = 1;
  return q;
}

async function main() {
  if (!process.argv.includes("--sim")) throw new Error("Falta --sim (confirmação de que é uma base de dados de demonstração).");
  const db = getDb();
  const host = new URL(process.env.DATABASE_URL!).host;
  // Encomendas reais pagas = base de dados a sério: recusa. As de exemplo são as @example.com
  // (as únicas que este script apaga e recria); outras não pagas ficam como estão.
  const [{ n: real }] = await db
    .select({ n: count() })
    .from(orders)
    .where(and(not(like(orders.buyerEmail, "%@example.com")), inArray(orders.status, ["paid", "refunded"])));
  if (real > 0) throw new Error(`Recusado: ${host} já tem ${real} encomendas reais pagas.`);
  console.log(`Base de dados: ${host}`);

  // Recomeça os dados de exemplo (só os de exemplo).
  await db.delete(orders).where(like(orders.buyerEmail, "%@example.com"));
  await db.delete(schoolVisits).where(like(schoolVisits.email, "%@example.com"));

  const today = lisbonToday().date;
  const catalog = (await loadCatalog()).filter((p) => p.active && p.group === "publico");
  const weight: Record<string, number> = { "visita-simples": 6, "visita-guiada": 3, "visita-guiada-museu-campo": 1, "visita-guiada-workshop-paleontologia": 1, "visita-guiada-grupos": 1 };
  const bag = catalog.flatMap((p) => Array.from({ length: weight[p.slug] ?? 1 }, () => p));

  let made = 0;
  const plan: { past: boolean; status: "paid" | "pending" | "expired" }[] = [
    ...Array.from({ length: 22 }, () => ({ past: true, status: "paid" as const })),
    ...Array.from({ length: 20 }, () => ({ past: false, status: "paid" as const })),
    ...Array.from({ length: 3 }, () => ({ past: false, status: "pending" as const })),
    ...Array.from({ length: 4 }, () => ({ past: true, status: "expired" as const })),
  ];

  for (const item of plan) {
    const p = pick(bag);
    const days = item.past ? sessionDays(p, addDays(today, -14), addDays(today, -1)) : sessionDays(p, addDays(today, 1), addDays(today, 21));
    if (!days.length) continue;
    const date = pick(days);
    const session = pick(p.sessions).start;
    const q = quote(p, { date: addDays(today, 30), session, quantities: quantities(p) });
    const fatal = q.errors.filter((e) => e.code !== "no-session");
    if (fatal.length || !q.lines.length) continue;

    const buyer = person();
    const visitAt = new Date(`${date}T${session}:00Z`);
    const created = new Date(visitAt.getTime() - int(1, 10) * 86400_000 - int(0, 600) * 60_000);
    const [o] = await db
      .insert(orders)
      .values({
        accessToken: randomBytes(24).toString("base64url"),
        status: "pending",
        productSlug: p.slug,
        productName: p.name.pt,
        visitDate: date,
        sessionStart: session,
        seats: q.seats,
        totalCents: q.totalCents,
        buyerName: buyer.name,
        buyerEmail: buyer.email,
        buyerNif: buyer.nif ?? null,
        locale: rnd() < 0.2 ? "en" : "pt",
        expiresAt: item.status === "pending" ? new Date(Date.now() + 50 * 60_000) : new Date(created.getTime() + 60 * 60_000),
        createdAt: item.status === "pending" ? new Date(Date.now() - int(2, 20) * 60_000) : created,
      })
      .returning();
    const byId = new Map(p.tickets.map((t) => [t.id, t]));
    await db.insert(orderLines).values(
      q.lines.map((l) => ({
        orderId: o.id,
        ticketTypeId: l.ticketId,
        ticketName: byId.get(l.ticketId)?.name.pt ?? "Bilhete",
        qty: l.qty,
        unitCents: l.unitCents,
        totalCents: l.totalCents,
        seatsPerUnit: byId.get(l.ticketId)?.seats ?? 1,
      })),
    );

    if (item.status === "expired") {
      await db.update(orders).set({ status: "expired" }).where(eq(orders.id, o.id));
    } else if (item.status === "paid") {
      const method = q.totalCents === 0 ? "FREE" : pick(METHODS);
      await markPaid({ orderNumber: o.number, amountCents: q.totalCents, method, paidAtRaw: null }, "exemplo");
      const paidAt = new Date(created.getTime() + int(1, 40) * 60_000);
      await db
        .update(orders)
        .set({
          paidAt,
          emailSentAt: paidAt,
          ...(item.past && buyer.nif && rnd() < 0.7 ? { invoiceRef: `FR 2026/${int(300, 520)}`, invoicedAt: visitAt } : {}),
        })
        .where(eq(orders.id, o.id));
      // Visitas passadas: quase todos entraram (registados no check-in à hora da sessão).
      if (item.past && rnd() < 0.9) {
        await db
          .update(tickets)
          .set({ status: "used", usedAt: new Date(visitAt.getTime() + int(0, 25) * 60_000), usedBy: "rececao@museulourinha.org" })
          .where(eq(tickets.orderId, o.id));
      }
    }
    made++;
  }

  // Pedidos de visitas escolares.
  const schools = [
    ["Escola Básica da Lourinhã", "4.º ano", 24, 3, "Visita guiada ao Museu", "Prof.ª Helena Marques", "confirmada", 5],
    ["Agrupamento de Escolas de Torres Vedras", "7.º ano", 48, 5, "Visita guiada Museu + Campo - Praia do Caniçal + Praia de Porto Batel", "Prof. Rui Carvalho", "pendente", 12],
    ["Colégio Santa Maria (Caldas da Rainha)", "2.º ano", 22, 4, "Visita simples ao Museu", "Prof.ª Sandra Lopes", "pendente", 9],
    ["Escola Secundária de Peniche", "10.º ano (Biologia e Geologia)", 30, 3, "Visita guiada ao Campo - Praia do Caniçal + Praia de Porto Batel", "Prof. Tiago Ferreira", "confirmada", 16],
    ["EB 2,3 do Bombarral", "6.º ano", 26, 3, 'Programa "O Museu vai à Escola!"', "Prof.ª Cristina Gomes", "recusada", 4],
  ] as const;
  for (const [name, year, students, companions, activity, teacher, status, inDays] of schools) {
    let date = addDays(today, inDays);
    while ([0, 1, 6].includes(new Date(`${date}T12:00:00Z`).getUTCDay())) date = addDays(date, 1);
    const [visit] = await db.insert(schoolVisits).values({
      status,
      visitDate: date,
      arrival: "09:30",
      endTime: "12:30",
      schoolName: name,
      address: "Rua da Escola, s/n",
      schoolYear: year,
      students,
      companions,
      schoolPhone: `261 ${int(100, 999)} ${int(100, 999)}`,
      nif: `6${String(int(10000000, 99999999))}`,
      activity,
      teacher,
      mobile: `91${int(1000000, 9999999)}`,
      email: `${slug(teacher.replace(/^Prof\.ª? /, ""))}@example.com`,
      createdAt: new Date(Date.now() - int(1, 6) * 86400_000),
    }).returning();
    const note = status === "confirmada" ? "Confirmado por telefone. Guia: Carla." : status === "recusada" ? "Sem guias disponíveis nessa data; propor outra." : null;
    if (note) await db.insert(schoolNotes).values({ visitId: visit.id, body: note, authorName: "Receção" });
  }

  // Dias em que o Museu fecha (feriados reais).
  for (const [date, reason] of [
    ["2026-12-25", "Natal"],
    ["2027-01-01", "Ano Novo"],
  ] as const) {
    const [exists] = await db.select({ id: closures.id }).from(closures).where(and(eq(closures.date, date), inArray(closures.reason, [reason])));
    if (!exists) await db.insert(closures).values({ date, reason });
  }

  const [{ n: paid }] = await db.select({ n: count() }).from(orders).where(eq(orders.status, "paid"));
  console.log(`Encomendas de exemplo criadas: ${made} (pagas: ${paid}). Visitas escolares: ${schools.length}. Datas fechadas: 25/12 e 1/1.`);
  process.exit(0);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
