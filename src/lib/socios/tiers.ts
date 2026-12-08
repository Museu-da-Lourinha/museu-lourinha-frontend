/**
 * Modalidades de sócio (Guardião) e valores das quotas anuais.
 * Os valores são os da página Ser Guardião (GuardioesPage.ways.prices nas mensagens):
 * se o Museu mudar um preço, mudar aqui e lá.
 * Mecenas/Empresas: valor livre, combinado com o Museu (não há adesão online).
 */
export const TIERS = ["individual", "jovem", "familia", "mecenas"] as const;
export type Tier = (typeof TIERS)[number];

/** Modalidades com adesão e pagamento online. */
export const ONLINE_TIERS = ["individual", "jovem", "familia"] as const satisfies readonly Tier[];

export const TIER_LABEL: Record<Tier, string> = {
  individual: "Individual",
  jovem: "Jovem / Estudante",
  familia: "Família",
  mecenas: "Mecenas / Empresas",
};

/** Quota anual em cêntimos (null = valor livre). */
export const TIER_PRICE: Record<Tier, number | null> = {
  individual: 1200,
  jovem: 1000,
  familia: 3400,
  mecenas: null,
};

export const MEMBER_STATUS_LABEL = { pendente: "Pendente", ativo: "Ativo", inativo: "Inativo" } as const;

/** Formas de pagamento de uma quota. */
export const QUOTA_METHODS = [
  ["online", "Online (MB WAY / Multibanco / cartão)"],
  ["rececao", "Na receção"],
  ["transferencia", "Transferência bancária"],
  ["mbway", "MB WAY (direto)"],
  ["numerario", "Numerário"],
  ["importacao", "Importação"],
  ["outro", "Outro"],
] as const;
export const QUOTA_METHOD_LABEL: Record<string, string> = Object.fromEntries(QUOTA_METHODS);

/** Ano civil corrente em Lisboa. */
export const currentYear = (now = new Date()) => Number(new Intl.DateTimeFormat("en-CA", { timeZone: "Europe/Lisbon", year: "numeric" }).format(now));

export const isTier = (v: unknown): v is Tier => typeof v === "string" && (TIERS as readonly string[]).includes(v);
