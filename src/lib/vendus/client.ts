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
  /** O stock é gerido no backoffice: o Vendus não mexe no seu. */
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
