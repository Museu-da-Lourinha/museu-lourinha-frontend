/**
 * Sócios de teste (dados inventados), enquanto o Museu não envia a lista real.
 *   DATABASE_URL=… npx tsx scripts/socios-teste.ts [email-para-testar]   cria
 *   DATABASE_URL=… npx tsx scripts/socios-teste.ts --apagar               apaga (só os de teste)
 *
 * Ficam marcados com origem "teste". O sócio com o email indicado fica com a quota
 * deste ano por pagar, para testar o link de acesso, o lembrete e o pagamento online.
 * Os outros sócios com quota em falta não têm email (o envio de teste do Resend só
 * entrega no email da conta).
 */
import { drizzle } from "drizzle-orm/postgres-js";
import { eq } from "drizzle-orm";
import postgres from "postgres";
import { memberQuotas, members } from "../src/lib/db/schema";

const url = process.env.DATABASE_URL;
if (!url) throw new Error("DATABASE_URL não está definido");
const client = postgres(url, { max: 1 });
const db = drizzle({ client });
const year = Number(new Intl.DateTimeFormat("en-CA", { timeZone: "Europe/Lisbon", year: "numeric" }).format(new Date()));

type T = "individual" | "jovem" | "familia" | "mecenas";
const PRICE: Record<T, number> = { individual: 1200, jovem: 1000, familia: 3400, mecenas: 10000 };

async function main() {
  if (process.argv.includes("--apagar")) {
    const r = await db.delete(members).where(eq(members.source, "teste")).returning({ id: members.id });
    console.log(`Apagados ${r.length} sócios de teste.`);
    return;
  }
  const mine = process.argv[2] && !process.argv[2].startsWith("-") ? process.argv[2].toLowerCase() : null;
  const people: { n: number | null; name: string; email: string | null; phone: string; tier: T; status: "ativo" | "pendente" | "inativo"; since: string; years: number[]; family?: string[] }[] = [
    { n: 1, name: "Ana Margarida Sousa", email: "ana.sousa@example.com", phone: "912 000 001", tier: "individual", status: "ativo", since: "2019-03-12", years: [year - 2, year - 1, year] },
    { n: 2, name: "Rui Pedro Carvalho", email: null, phone: "913 000 002", tier: "individual", status: "ativo", since: "2020-06-01", years: [year - 2, year - 1] },
    { n: 3, name: "Família Henriques", email: "familia.henriques@example.com", phone: "914 000 003", tier: "familia", status: "ativo", since: "2021-09-20", years: [year - 1, year], family: ["Joana Henriques", "Tomás Henriques", "Leonor Henriques"] },
    { n: 4, name: "Beatriz Lopes", email: null, phone: "915 000 004", tier: "jovem", status: "ativo", since: "2023-02-14", years: [year - 1] },
    { n: 5, name: "Carlos Mendes", email: "carlos.mendes@example.com", phone: "916 000 005", tier: "individual", status: "ativo", since: "2018-11-03", years: [year - 3, year - 2, year - 1, year] },
    { n: 6, name: "Padaria Exemplo, Lda.", email: null, phone: "261 000 006", tier: "mecenas", status: "ativo", since: "2022-01-10", years: [year - 1] },
    { n: 7, name: "Manuel Antunes", email: null, phone: "917 000 007", tier: "individual", status: "inativo", since: "2015-05-05", years: [year - 5] },
    { n: null, name: "Sofia Teixeira (inscrição online por concluir)", email: "sofia.teixeira@example.com", phone: "918 000 008", tier: "individual", status: "pendente", since: "", years: [] },
  ];
  if (mine) people.push({ n: 8, name: "João Teste Mateus", email: mine, phone: "919 000 009", tier: "individual", status: "ativo", since: `${year - 1}-04-22`, years: [year - 1] });

  for (const p of people) {
    const [m] = await db
      .insert(members)
      .values({
        number: p.n,
        name: p.name,
        email: p.email,
        phone: p.phone,
        tier: p.tier,
        status: p.status,
        joinedOn: p.since || null,
        address: "Rua de Teste, 1",
        postalCode: "2530-000",
        city: "Lourinhã",
        family: p.family?.map((name) => ({ name })) ?? null,
        source: "teste",
        notes: "Sócio de teste (dados inventados).",
      })
      .returning({ id: members.id });
    if (p.years.length)
      await db.insert(memberQuotas).values(
        p.years.map((y) => ({ memberId: m.id, year: y, amountCents: PRICE[p.tier], method: y === year ? "rececao" : "transferencia", paidOn: `${y}-02-15`, recordedBy: "teste" })),
      );
  }
  console.log(`Criados ${people.length} sócios de teste.`);
}

main()
  .catch((e) => {
    console.error(e);
    process.exitCode = 1;
  })
  .finally(() => client.end());
