/**
 * Cliente mínimo da API do Vendus (v1.1), só servidor. Sem dependências: fetch + Basic auth
 * (a chave da API é o utilizador, sem palavra-passe).
 *
 * Variáveis de ambiente:
 * - VENDUS_API_KEY       chave da API (Vendus → Configuração → Integrações → API)
 * - VENDUS_REGISTER_ID   id da caixa do tipo "API" (ex.: "Loja online")
 * - VENDUS_MODE          "tests" (por omissão: documentos sem valor fiscal) ou "normal"
 * - VENDUS_TICKET_TAX    IVA dos bilhetes: NOR, INT, RED, ISE:<motivo> (ex.: ISE:M07).
 *                        Obrigatória em modo normal (a confirmar com a contabilidade).
 * - VENDUS_QUOTA_TAX     IVA das quotas de sócio, no mesmo formato. Sem ele, em modo normal,
 *                        as quotas não são faturadas (a contabilidade decide).
 * - VENDUS_POS_REGISTER_ID  caixa do tipo API para as vendas da receção ("Receção"); sem ela,
 *                        usa VENDUS_REGISTER_ID.
 * - VENDUS_PAYMENT_IDS   ids dos métodos de pagamento do Vendus por método da ifthenpay,
 *                        ex.: "MBWAY=123,MB=124,CCARD=125,*=124" ("*" = qualquer outro).
 *
 * - VENDUS_STORE_ID      loja do Vendus onde está o stock da loja do Museu (opcional: sem ela,
 *                        usa o stock total).
 * - VENDUS_STOCK         "off" desliga o stock vindo do Vendus (o site volta a gerir o seu).
 *
 * Sem VENDUS_API_KEY ou VENDUS_REGISTER_ID a faturação automática fica desligada.
 */

const BASE = "https://www.vendus.pt/ws/v1.1";

export type VendusMode = "tests" | "normal";

export type VendusTax = { id: string; exemption?: string };

/** "NOR", "ISE:M07"… → { id, exemption }. Em modo de testes, sem valor, usa NOR. */
function parseTax(raw: string | undefined, mode: VendusMode): VendusTax | null {
  const v = raw?.trim() || (mode === "tests" ? "NOR" : "");
  if (!v) return null;
  const [id, exemption] = v.split(":");
  return { id: id.toUpperCase(), exemption: exemption?.toUpperCase() };
}

export type VendusConfig = {
  key: string;
  registerId: number;
  posRegisterId: number;
  mode: VendusMode;
  tax: VendusTax | null;
  quotaTax: VendusTax | null;
  paymentIds: Record<string, number>;
  storeId?: number;
};

export function vendusConfig(): VendusConfig | null {
  const key = process.env.VENDUS_API_KEY;
  const registerId = Number(process.env.VENDUS_REGISTER_ID);
  if (!key || !registerId) return null;
  const mode: VendusMode = process.env.VENDUS_MODE === "normal" ? "normal" : "tests";
  const paymentIds: Record<string, number> = {};
  for (const pair of (process.env.VENDUS_PAYMENT_IDS ?? "").split(",")) {
    const [k, v] = pair.split("=").map((x) => x.trim());
    if (k && Number(v)) paymentIds[k] = Number(v);
  }
  return {
    key,
    registerId,
    posRegisterId: Number(process.env.VENDUS_POS_REGISTER_ID) || registerId,
    mode,
    tax: parseTax(process.env.VENDUS_TICKET_TAX, mode),
    quotaTax: parseTax(process.env.VENDUS_QUOTA_TAX, mode),
    paymentIds,
    storeId: Number(process.env.VENDUS_STORE_ID) || undefined,
  };
}

export class VendusError extends Error {
  constructor(
    message: string,
    readonly status: number,
  ) {
    super(message);
  }
}

async function call<T>(cfg: VendusConfig, path: string, init: RequestInit = {}): Promise<T> {
  const res = await fetch(`${BASE}${path}`, {
    ...init,
    headers: {
      Authorization: `Basic ${Buffer.from(`${cfg.key}:`).toString("base64")}`,
      "Content-Type": "application/json",
      Accept: "application/json",
    },
    signal: AbortSignal.timeout(20_000),
    cache: "no-store",
  });
  const text = await res.text();
  let body: unknown = null;
  try {
    body = text ? JSON.parse(text) : null;
  } catch {
    /* resposta não JSON */
  }
  if (!res.ok) {
    const errs = (body as { errors?: { code?: string; message?: unknown }[] } | null)?.errors;
    const msg = errs?.length
      ? errs.map((e) => `${e.code ?? ""} ${typeof e.message === "string" ? e.message : JSON.stringify(e.message)}`.trim()).join("; ")
      : `HTTP ${res.status} ${text.slice(0, 200)}`;
    throw new VendusError(msg, res.status);
  }
  return body as T;
}

export type VendusItem = {
  reference: string;
  title: string;
  qty: number;
  gross_price: number;
  type_id: "P" | "S" | "O";
  tax_id: string;
  tax_exemption?: string;
  /** Nota de crédito: a linha da fatura original que se credita (linha 1 = primeira). */
  reference_document?: { document_number: string; document_row: number };
};

export type VendusDocumentInput = {
  type: "FR" | "NC";
  /** Nota de crédito: motivo. */
  notes?: string;
  /** "out" tira do stock do Vendus (com o stock lá, ver vendus-stock.server.ts); "none" não mexe. */
  stock_operation?: "in" | "out" | "none";
  external_reference: string;
  tx_id: string;
  items: VendusItem[];
  payments?: { id: number; amount: number }[];
  client?: { name?: string; fiscal_id?: string; email?: string; send_email: "yes" | "no" };
};

export type VendusDocument = {
  id: number;
  number: string;
  type?: string;
  atcud?: string;
  amount_gross?: string | number;
  external_reference?: string;
  output?: string;
};

export function createDocument(
  cfg: VendusConfig,
  doc: VendusDocumentInput,
  opts: { registerId?: number } = {},
): Promise<VendusDocument> {
  return call<VendusDocument>(cfg, "/documents/", {
    method: "POST",
    body: JSON.stringify({
      ...doc,
      register_id: opts.registerId ?? cfg.registerId,
      mode: cfg.mode,
      output: "pdf_url",
      errors_full: "yes",
    }),
  });
}

/** Documento já emitido com esta referência externa (n.º da encomenda), se existir. */
export async function findDocument(cfg: VendusConfig, externalReference: string): Promise<VendusDocument | null> {
  try {
    const list = await call<VendusDocument[]>(
      cfg,
      `/documents/?external_reference=${encodeURIComponent(externalReference)}&mode=${cfg.mode}`,
    );
    return (Array.isArray(list) ? list : []).find((d) => d.external_reference === externalReference) ?? null;
  } catch (e) {
    if (e instanceof VendusError && e.status === 404) return null; // "No data"
    throw e;
  }
}

/**
 * PDF (A4) do documento. Ao ler um documento já emitido, o Vendus não devolve ligação
 * (output=pdf_url só funciona ao criar): pede-se o PDF em base64 e serve-se diretamente.
 */
export async function documentPdf(cfg: VendusConfig, id: number): Promise<{ pdf: Uint8Array<ArrayBuffer>; number: string | null } | null> {
  const d = await call<VendusDocument>(cfg, `/documents/${id}/?output=pdf&mode=${cfg.mode}`);
  if (typeof d.output !== "string" || !d.output) return null;
  const pdf = Buffer.from(d.output, "base64");
  if (pdf.subarray(0, 5).toString() !== "%PDF-") return null;
  return { pdf: new Uint8Array(pdf), number: d.number ?? null };
}

/** Resposta HTTP com o PDF, para abrir no browser. */
export function pdfResponse(doc: { pdf: Uint8Array<ArrayBuffer>; number: string | null }): Response {
  const name = (doc.number ?? "documento").replace(/[^\w.-]+/g, "-");
  return new Response(doc.pdf, {
    headers: {
      "Content-Type": "application/pdf",
      "Content-Disposition": `inline; filename="${name}.pdf"`,
      "Cache-Control": "private, no-store",
    },
  });
}

/** Talão para impressão no browser (HTML do modelo da caixa; impressora de 80 mm). */
export async function documentHtml(cfg: VendusConfig, id: number, second = false): Promise<string | null> {
  const d = await call<VendusDocument>(
    cfg,
    `/documents/${id}/?output=html&mode=${cfg.mode}${second ? "&output_version=SECOND" : ""}`,
  );
  return typeof d.output === "string" && d.output.length > 0 ? d.output : null;
}

/** IVA de um produto da loja (taxa em %) no formato do Vendus. 0% = isento (motivo em VENDUS_SHOP_EXEMPTION, por omissão M07). */
/** Taxa de IVA (%) de um produto do Vendus (inverso de taxForRate). */
export function rateForTax(taxId: string | undefined): number | null {
  switch ((taxId ?? "").toUpperCase()) {
    case "NOR":
      return 23;
    case "INT":
      return 13;
    case "RED":
      return 6;
    case "ISE":
    case "NS":
      return 0;
    default:
      return null;
  }
}

export function taxForRate(rate: number): VendusTax {
  if (rate >= 23) return { id: "NOR" };
  if (rate >= 13) return { id: "INT" };
  if (rate >= 6) return { id: "RED" };
  return { id: "ISE", exemption: (process.env.VENDUS_SHOP_EXEMPTION || "M07").toUpperCase() };
}

export type TillOperation = "open" | "close" | "in" | "out";

/**
 * Movimento de caixa no Vendus (abertura, fecho, entrada ou saída de numerário).
 * Só para o registo do Vendus: o backoffice é a referência.
 */
export async function registerMovement(
  cfg: VendusConfig,
  operation: TillOperation,
  amountCents: number,
  description?: string,
): Promise<void> {
  await call(cfg, `/registers/${cfg.posRegisterId}/movements/`, {
    method: "POST",
    body: JSON.stringify({
      operation,
      type: "NU",
      amount: Math.round(amountCents) / 100,
      ...(description ? { description: description.slice(0, 120) } : {}),
    }),
  });
}

/* ---------------- Produtos e stock ---------------- */

export type VendusProduct = {
  id: number;
  reference: string;
  title: string;
  gross_price: string;
  type_id?: string;
  tax_id?: string;
  tax_exemption?: string;
  category_id?: number | null;
  stock_control: number;
  stock: number;
  stock_store?: { store_id: number; qty: number }[] | null;
  status: string;
};

export type VendusProductInput = {
  reference: string;
  unit_id?: number;
  title: string;
  gross_price: number;
  /** P = produto (loja), S = serviço (bilhetes). */
  type_id: "P" | "S";
  tax_id: string;
  tax_exemption?: string;
  category_id?: number;
  stock_control: 0 | 1;
  stock_type?: "M";
  status: "on" | "off";
};

const noData = (e: unknown) => e instanceof VendusError && e.status === 404;

/** Todos os produtos (paginado). `ids`: só estes. */
export async function listProducts(cfg: VendusConfig, opts: { ids?: number[] } = {}): Promise<VendusProduct[]> {
  const out: VendusProduct[] = [];
  const perPage = 100;
  for (let page = 1; page <= 100; page++) {
    const q = new URLSearchParams({ per_page: String(perPage), page: String(page), status: "all" });
    if (opts.ids?.length) q.set("ids", opts.ids.join(","));
    let rows: VendusProduct[];
    try {
      rows = await call<VendusProduct[]>(cfg, `/products/?${q}`);
    } catch (e) {
      if (noData(e)) break;
      throw e;
    }
    out.push(...rows);
    if (rows.length < perPage) break;
  }
  return out;
}

export async function findProductByReference(cfg: VendusConfig, reference: string): Promise<VendusProduct | null> {
  try {
    const rows = await call<VendusProduct[]>(cfg, `/products/?${new URLSearchParams({ reference, status: "all" })}`);
    return rows.find((r) => r.reference === reference) ?? null;
  } catch (e) {
    if (noData(e)) return null;
    throw e;
  }
}

let unitCache: number | null = null;
/** Unidade por omissão do Vendus ("Uni"): obrigatória para criar produtos. */
async function defaultUnitId(cfg: VendusConfig): Promise<number | undefined> {
  if (unitCache) return unitCache;
  const units = await call<{ id: number; title: string; default: number }[]>(cfg, "/products/units/").catch(() => []);
  unitCache = (units.find((u) => u.default) ?? units.find((u) => /^un/i.test(u.title)) ?? units[0])?.id ?? null;
  return unitCache ?? undefined;
}

export async function createProduct(cfg: VendusConfig, p: VendusProductInput): Promise<VendusProduct> {
  const unit_id = p.unit_id ?? (await defaultUnitId(cfg));
  return call<VendusProduct>(cfg, "/products/", { method: "POST", body: JSON.stringify({ ...p, ...(unit_id ? { unit_id } : {}) }) });
}

export function updateProduct(cfg: VendusConfig, id: number, p: Partial<VendusProductInput>): Promise<VendusProduct> {
  return call<VendusProduct>(cfg, `/products/${id}/`, { method: "PATCH", body: JSON.stringify(p) });
}

/** Movimento de stock: add/remove somam ou tiram; reset fixa o valor. */
export async function moveProductStock(
  cfg: VendusConfig,
  m: { productId: number; type: "add" | "remove" | "reset"; amount: number; storeId?: number; note?: string },
): Promise<void> {
  await call(cfg, "/products/stocks/", {
    method: "POST",
    body: JSON.stringify({
      product_id: m.productId,
      type: m.type,
      amount: m.amount,
      ...(m.storeId ? { store_id: m.storeId } : {}),
      ...(m.note ? { obs: m.note.slice(0, 200) } : {}),
    }),
  });
}

/**
 * Stock do produto: o da loja indicada (VENDUS_STORE_ID) ou a soma das lojas. Lê-se de
 * `stock_store`: o campo `stock` do Vendus nem sempre vem certo (visto a 0 com 12 na loja).
 */
export function productStock(p: VendusProduct, storeId?: number): number {
  if (Array.isArray(p.stock_store) && p.stock_store.length) {
    if (storeId) return Number(p.stock_store.find((x) => Number(x.store_id) === storeId)?.qty) || 0;
    return p.stock_store.reduce((sum, x) => sum + (Number(x.qty) || 0), 0);
  }
  return Number(p.stock) || 0;
}

export type VendusCategory = { id: number; title: string; status: string };

const categoryCache = new Map<string, number>();
/** Id da categoria de produtos com este nome; cria-a se não existir. */
export async function categoryId(cfg: VendusConfig, title: string): Promise<number> {
  const cached = categoryCache.get(title);
  if (cached) return cached;
  const all = await call<VendusCategory[]>(cfg, "/products/categories/").catch((e) => {
    if (noData(e)) return [] as VendusCategory[];
    throw e;
  });
  const norm = (x: string) => x.trim().toLowerCase();
  let cat = all.find((c) => norm(c.title) === norm(title) && c.status !== "delete");
  if (!cat) cat = await call<VendusCategory>(cfg, "/products/categories/", { method: "POST", body: JSON.stringify({ title, status: "on" }) });
  categoryCache.set(title, Number(cat.id));
  return Number(cat.id);
}
