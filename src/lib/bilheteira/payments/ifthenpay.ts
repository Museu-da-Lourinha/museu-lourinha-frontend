import { timingSafeEqual } from "node:crypto";
import type { ConfirmedPayment, CreateLinkInput, PaymentLink, PaymentProvider } from "./types";
import { parseEuros, toEuros } from "./types";

/**
 * ifthenpay — Pay by Link / PINPAY (página de pagamento alojada com MB WAY,
 * Multibanco e cartão, conforme as contas ativas na Gateway Key).
 *
 * Referência: coleção Postman oficial (ifthenpay.com/docs/tools/postman-collection),
 * pedidos "Request New Payment Link and PINPAY Code", "Enable or Disable Payment
 * Link", "Activate Callback for Gateway Accounts" e "List of Payments - REST".
 *
 * Variáveis: IFTHENPAY_GATEWAY_KEY, IFTHENPAY_ANTI_PHISHING_KEY e (reconciliação,
 * reembolsos, ativação do callback) IFTHENPAY_BACKOFFICE_KEY.
 */

const API = "https://api.ifthenpay.com";

function env(name: string): string {
  const v = process.env[name];
  if (!v) throw new Error(`${name} não está definido`);
  return v;
}

export const ifthenpay: PaymentProvider = {
  name: "ifthenpay",

  async createLink(i: CreateLinkInput): Promise<PaymentLink> {
    const res = await fetch(`${API}/gateway/pinpay/${encodeURIComponent(env("IFTHENPAY_GATEWAY_KEY"))}`, {
      method: "POST",
      headers: { "Content-Type": "application/json", Accept: "application/json" },
      body: JSON.stringify({
        id: String(i.orderNumber),
        amount: toEuros(i.amountCents),
        description: i.description.slice(0, 200),
        lang: i.locale === "en" ? "en" : "pt",
        expiredate: i.expiresOn.replaceAll("-", ""),
        success_url: i.successUrl,
        error_url: i.errorUrl,
        cancel_url: i.cancelUrl,
        btnCloseUrl: i.closeUrl,
        btnCloseLabel: i.locale === "en" ? "Back to the Museum" : "Voltar ao Museu",
      }),
      cache: "no-store",
      signal: AbortSignal.timeout(15000),
    });
    const text = await res.text();
    let data: { RedirectUrl?: string; PinCode?: string } = {};
    try {
      data = JSON.parse(text);
    } catch {
      /* resposta não-JSON: tratada abaixo */
    }
    if (!res.ok || !data.RedirectUrl) throw new Error(`ifthenpay: falha a criar link (${res.status}) ${text.slice(0, 300)}`);
    return { url: data.RedirectUrl, pin: data.PinCode };
  },

  async disableLink(url: string): Promise<void> {
    // REQUEST_STATUS: valor para "desativar" não documentado; 0 é uma suposição — CONFIRMAR com a conta de testes.
    await fetch(`${API}/gateway/pinpay/${encodeURIComponent(env("IFTHENPAY_GATEWAY_KEY"))}/0`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ url }),
      cache: "no-store",
      signal: AbortSignal.timeout(15000),
    }).catch(() => undefined);
  },
};

/** Compara a chave anti-phishing recebida no callback, em tempo constante. */
export function validAntiPhishingKey(received: string | null): boolean {
  const expected = process.env.IFTHENPAY_ANTI_PHISHING_KEY;
  if (!expected || !received) return false;
  const a = Buffer.from(received);
  const b = Buffer.from(expected);
  return a.length === b.length && timingSafeEqual(a, b);
}

/**
 * Parâmetros do callback Pay by Link, configurado na ifthenpay como:
 * {SITE}/api/bilheteira/ifthenpay/callback?key=[ANTI_PHISHING_KEY]&id=[ID]&amount=[AMOUNT]&payment_datetime=[PAYMENT_DATETIME]&payment_method=[PAYMENT_METHOD]
 */
export function parseCallback(params: URLSearchParams): ConfirmedPayment | null {
  const id = params.get("id") ?? params.get("orderId");
  const amountCents = parseEuros(params.get("amount"));
  if (!id || !/^\d{1,15}$/.test(id) || amountCents === null) return null;
  return {
    orderNumber: Number(id),
    amountCents,
    method: params.get("payment_method"),
    paidAtRaw: params.get("payment_datetime"),
  };
}

/** "dd-MM-yyyy HH:mm:ss" (hora de Lisboa) para os filtros da List of Payments. */
function ifthenpayDate(d: Date): string {
  const p = new Intl.DateTimeFormat("en-GB", {
    timeZone: "Europe/Lisbon",
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
    hourCycle: "h23",
  }).formatToParts(d);
  const g = (t: string) => p.find((x) => x.type === t)?.value ?? "00";
  return `${g("day")}-${g("month")}-${g("year")} ${g("hour")}:${g("minute")}:${g("second")}`;
}

/** Pagamentos recebidos num intervalo (reconciliação diária). Requer IFTHENPAY_BACKOFFICE_KEY. */
export async function listPayments(from: Date, to: Date): Promise<ConfirmedPayment[]> {
  const res = await fetch(`${API}/v2/payments/read`, {
    method: "POST",
    headers: { "Content-Type": "application/json", Accept: "application/json" },
    body: JSON.stringify({
      boKey: env("IFTHENPAY_BACKOFFICE_KEY"),
      entity: "",
      subEntity: "",
      reference: "",
      orderId: "",
      amount: "",
      requestId: "",
      dateStart: ifthenpayDate(from),
      dateEnd: ifthenpayDate(to),
    }),
    cache: "no-store",
    signal: AbortSignal.timeout(30000),
  });
  if (!res.ok) throw new Error(`ifthenpay: List of Payments falhou (${res.status})`);
  const data = (await res.json()) as {
    payments?: { orderId?: string; amount?: number | string; entity?: string; paymentDate?: string }[];
  };
  // O exemplo da documentação mostra `amount` como número (22750 com netAmount 22749.14):
  // trata-se como euros, tal como no resto da API. Confirmar com a conta de testes.
  return (data.payments ?? [])
    .filter((p) => p.orderId && /^\d{1,15}$/.test(p.orderId.replace(/^0+/, "") || "0"))
    .map((p) => ({
      orderNumber: Number(p.orderId),
      amountCents: parseEuros(p.amount ?? null) ?? -1,
      method: p.entity ?? null,
      paidAtRaw: p.paymentDate ?? null,
    }));
}
