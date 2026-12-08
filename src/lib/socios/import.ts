import { normHeader, parseCsv } from "./csv";
import { TIER_PRICE, type Tier } from "./tiers";

/**
 * Importação da lista de sócios (CSV). Colunas reconhecidas (o nome pode variar;
 * maiúsculas e acentos não contam): numero, nome, email, telefone, nif, morada,
 * codigo postal, localidade, data nascimento, modalidade, socio desde, estado,
 * quotas pagas (anos separados por espaço, vírgula ou "/"), notas.
 */
const COLS: Record<string, string[]> = {
  number: ["numero", "n", "nsocio", "numerodesocio", "nr", "num", "socion"],
  name: ["nome", "nomecompleto", "name"],
  email: ["email", "mail", "correioeletronico"],
  phone: ["telefone", "telemovel", "contacto", "tel", "phone"],
  nif: ["nif", "contribuinte", "numerocontribuinte"],
  address: ["morada", "endereco", "address"],
  postalCode: ["codigopostal", "cp", "codpostal"],
  city: ["localidade", "cidade", "city"],
  birthDate: ["datanascimento", "datadenascimento", "nascimento"],
  tier: ["modalidade", "tipo", "categoria", "quota"],
  joinedOn: ["sociodesde", "dataadesao", "datadeadesao", "adesao", "datainscricao"],
  status: ["estado", "situacao"],
  years: ["quotaspagas", "anospagos", "quotas", "anos"],
  notes: ["notas", "observacoes", "obs"],
};

export const IMPORT_COLUMNS = ["numero", "nome", "email", "telefone", "nif", "morada", "codigo postal", "localidade", "data nascimento", "modalidade", "socio desde", "estado", "quotas pagas", "notas"];

export type ImportRow = {
  line: number;
  number: number | null;
  name: string;
  email: string | null;
  phone: string | null;
  nif: string | null;
  address: string | null;
  postalCode: string | null;
  city: string | null;
  birthDate: string | null;
  tier: Tier;
  joinedOn: string | null;
  status: "ativo" | "inativo";
  years: number[];
  notes: string | null;
  errors: string[];
};

/** "31/12/2020", "2020-12-31" ou "2020" → AAAA-MM-DD. */
function toDate(v: string): string | null {
  if (!v) return null;
  let m = v.match(/^(\d{4})-(\d{1,2})-(\d{1,2})/);
  if (m) return `${m[1]}-${m[2].padStart(2, "0")}-${m[3].padStart(2, "0")}`;
  m = v.match(/^(\d{1,2})[/.-](\d{1,2})[/.-](\d{4})$/);
  if (m) return `${m[3]}-${m[2].padStart(2, "0")}-${m[1].padStart(2, "0")}`;
  m = v.match(/^(\d{4})$/);
  if (m) return `${m[1]}-01-01`;
  return "invalid";
}

function toTier(v: string): Tier | null {
  const n = normHeader(v);
  if (!n || n.startsWith("indiv")) return "individual";
  if (n.startsWith("jov") || n.startsWith("estud")) return "jovem";
  if (n.startsWith("fam")) return "familia";
  if (n.startsWith("mec") || n.startsWith("emp")) return "mecenas";
  return null;
}

export function parseImport(text: string): { rows: ImportRow[]; unknownColumns: string[]; error?: string } {
  const table = parseCsv(text);
  if (table.length < 2) return { rows: [], unknownColumns: [], error: "O ficheiro não tem linhas de sócios (precisa de uma linha de cabeçalho e pelo menos um sócio)." };
  const header = table[0].map(normHeader);
  const idx: Record<string, number> = {};
  const unknown: string[] = [];
  header.forEach((h, i) => {
    const key = Object.entries(COLS).find(([, names]) => names.includes(h))?.[0];
    if (key && idx[key] === undefined) idx[key] = i;
    else if (h) unknown.push(table[0][i]);
  });
  if (idx.name === undefined) return { rows: [], unknownColumns: unknown, error: 'Falta a coluna "nome".' };

  const rows = table.slice(1).map((r, i): ImportRow => {
    const get = (k: string) => (idx[k] === undefined ? "" : (r[idx[k]] ?? "").trim());
    const errors: string[] = [];
    const num = get("number").replace(/\D/g, "");
    const email = get("email").toLowerCase();
    if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) errors.push("email inválido");
    const tier = toTier(get("tier"));
    if (!tier) errors.push(`modalidade desconhecida ("${get("tier")}")`);
    const birth = toDate(get("birthDate"));
    const joined = toDate(get("joinedOn"));
    if (birth === "invalid") errors.push("data de nascimento inválida");
    if (joined === "invalid") errors.push('data em "sócio desde" inválida');
    const years = [...new Set((get("years").match(/\d{4}/g) ?? []).map(Number))].filter((y) => y >= 1990 && y <= 2100).sort();
    const st = normHeader(get("status"));
    const name = get("name");
    if (name.length < 2) errors.push("sem nome");
    return {
      line: i + 2,
      number: num ? Number(num) : null,
      name,
      email: email || null,
      phone: get("phone") || null,
      nif: get("nif").replace(/\s/g, "") || null,
      address: get("address") || null,
      postalCode: get("postalCode") || null,
      city: get("city") || null,
      birthDate: birth === "invalid" ? null : birth,
      tier: tier ?? "individual",
      joinedOn: joined === "invalid" ? null : joined,
      status: st.startsWith("inat") || st.startsWith("desist") || st.startsWith("sai") ? "inativo" : "ativo",
      years,
      notes: get("notes") || null,
      errors,
    };
  });

  // Duplicados dentro do próprio ficheiro.
  const seenN = new Map<number, number>();
  const seenE = new Map<string, number>();
  for (const r of rows) {
    if (r.number != null) {
      if (seenN.has(r.number)) r.errors.push(`n.º repetido (linha ${seenN.get(r.number)})`);
      else seenN.set(r.number, r.line);
    }
    if (r.email) {
      if (seenE.has(r.email)) r.errors.push(`email repetido (linha ${seenE.get(r.email)})`);
      else seenE.set(r.email, r.line);
    }
  }
  return { rows, unknownColumns: unknown };
}

/** Valor a registar nas quotas importadas (o da modalidade; 0 para Mecenas). */
export const importQuotaAmount = (tier: Tier) => TIER_PRICE[tier] ?? 0;
