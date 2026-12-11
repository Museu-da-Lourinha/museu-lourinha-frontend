/**
 * Escolha automática de bilhetes na Visita Simples (decisões do Museu, 11/12/2026):
 * - famílias só com "Adulto" e "Criança dos 6 aos 11 anos";
 * - crianças até aos 5 anos grátis, contam para a lotação (bilhete novo de 0 €);
 * - preço de grupo automático a partir de 10 visitantes;
 * - sénior, estudante e jornalista: comprovativo na receção.
 * Idempotente. Uso: DATABASE_URL=… npx tsx scripts/bilhetes-inteligentes.ts
 */
import postgres from "postgres";

const SLUG = "visita-simples";
const ADULTO = "1388857";
const CRIANCA = "1388860";
const SENIOR = "1388861";
const ESTUDANTE = "1388862";
const JORNALISTA = "1388864";
const GRUPO = "1388866";
const FAMILIAS: Record<string, Record<string, number>> = {
  "1771217": { [ADULTO]: 2, [CRIANCA]: 1 },
  "1771218": { [ADULTO]: 2, [CRIANCA]: 2 },
  "1771219": { [ADULTO]: 2, [CRIANCA]: 3 },
  "1771220": { [ADULTO]: 1, [CRIANCA]: 2 },
};
const ATE5 = "visita-simples-ate-5";

(async () => {
  const sql = postgres(process.env.DATABASE_URL!, { max: 1 });
  const rows = await sql`select id, name_pt, price_cents, sort from ticket_types where product_slug = ${SLUG} order by sort`;
  const ids = new Set(rows.map((r) => r.id as string));
  const missing = [ADULTO, CRIANCA, SENIOR, ESTUDANTE, JORNALISTA, GRUPO, ...Object.keys(FAMILIAS)].filter((x) => !ids.has(x));
  if (missing.length) {
    console.error("Bilhetes em falta, nada foi alterado:", missing);
    process.exit(1);
  }
  await sql.begin(async (t) => {
    for (const [id, covers] of Object.entries(FAMILIAS)) await t`update ticket_types set covers = ${t.json(covers)}, group_of = null where id = ${id}`;
    await t`update ticket_types set group_of = ${t.json([ADULTO, CRIANCA, SENIOR, ESTUDANTE])}, covers = null where id = ${GRUPO}`;
    await t`update ticket_types set requires_id = true where id in ${t([SENIOR, ESTUDANTE, JORNALISTA])}`;
    const crianca = rows.find((r) => r.id === CRIANCA)!;
    await t`
      insert into ticket_types (id, product_slug, active, sort, name_pt, name_en, price_cents, min_qty, max_qty, seats)
      values (${ATE5}, ${SLUG}, true, ${crianca.sort}, 'Criança até aos 5 anos', 'Child up to 5 years old', 0, 1, 20, 1)
      on conflict (id) do nothing`;
  });
  const after = await sql`select id, name_pt, price_cents, covers, group_of, requires_id from ticket_types where product_slug = ${SLUG} and active order by sort`;
  for (const r of after) console.log(r.id.padEnd(22), String(r.price_cents).padStart(5), r.requires_id ? "ID " : "   ", JSON.stringify(r.covers ?? r.group_of ?? ""), r.name_pt);
  await sql.end();
})();
