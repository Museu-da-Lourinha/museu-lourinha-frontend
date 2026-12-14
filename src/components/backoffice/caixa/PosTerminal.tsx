"use client";

import { useMemo, useRef, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { submitPosSale } from "@/lib/caixa/actions";
import type { PosCartLine, PosMethod, PosShopOption, PosTicketOption } from "@/lib/caixa/sales.server";

const METHODS: { value: PosMethod; label: string }[] = [
  { value: "numerario", label: "Numerário" },
  { value: "cartao", label: "Cartão (TPA)" },
  { value: "mbway", label: "MB WAY" },
];

const eur = (c: number) => (c / 100).toLocaleString("pt-PT", { style: "currency", currency: "EUR" });

/** "12,5" / "12.50" / "12" → cêntimos (ou null). */
function parseEuros(v: string): number | null {
  const s = v.trim().replace(/\s/g, "").replace(",", ".");
  if (!/^\d+(\.\d{0,2})?$/.test(s)) return null;
  return Math.round(Number(s) * 100);
}

type CartItem = { key: string; title: string; unitCents: number; qty: number; max: number | null; line: PosCartLine };

/** Caixa da receção: bilhetes do dia e produtos da loja, cesto, pagamento. */
export function PosTerminal({ ticketOptions, shopOptions, invoicing }: { ticketOptions: PosTicketOption[]; shopOptions: PosShopOption[]; invoicing: boolean }) {
  const router = useRouter();
  const [tab, setTab] = useState<"bilhetes" | "loja">(ticketOptions.length ? "bilhetes" : "loja");
  const [q, setQ] = useState("");
  const [cart, setCart] = useState<CartItem[]>([]);
  const [method, setMethod] = useState<PosMethod>("numerario");
  const [cash, setCash] = useState("");
  const [buyer, setBuyer] = useState({ name: "", nif: "", email: "" });
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();
  const searchRef = useRef<HTMLInputElement>(null);

  const total = cart.reduce((s, i) => s + i.qty * i.unitCents, 0);
  const cashCents = parseEuros(cash);
  const change = method === "numerario" && cashCents != null ? cashCents - total : null;

  /** Lugares já no cesto para uma sessão. */
  const seatsInCart = (key: string, opts: PosTicketOption) =>
    cart.filter((i) => i.line.kind === "bilhete" && `${i.line.productSlug}|${i.line.session}` === key).reduce((n, i) => n + i.qty * (opts.types.find((t) => t.id === (i.line as { ticketTypeId: string }).ticketTypeId)?.seats ?? 1), 0);

  function add(item: Omit<CartItem, "qty">) {
    setError(null);
    setCart((c) => {
      const cur = c.find((i) => i.key === item.key);
      if (cur) {
        if (cur.max != null && cur.qty >= cur.max) return c;
        return c.map((i) => (i.key === item.key ? { ...i, qty: i.qty + 1, line: { ...i.line, qty: i.qty + 1 } } : i));
      }
      if (item.max != null && item.max < 1) return c;
      return [...c, { ...item, qty: 1, line: { ...item.line, qty: 1 } }];
    });
  }

  function setQty(key: string, qty: number) {
    setCart((c) =>
      qty <= 0
        ? c.filter((i) => i.key !== key)
        : c.map((i) => {
            if (i.key !== key) return i;
            const n = i.max != null ? Math.min(qty, i.max) : qty;
            return { ...i, qty: n, line: { ...i.line, qty: n } };
          }),
    );
  }

  function addTicket(o: PosTicketOption, t: PosTicketOption["types"][number]) {
    const left = o.seatsLeft == null ? null : o.seatsLeft - seatsInCart(o.key, o);
    if (left != null && left < t.seats) {
      setError(`${o.productName} às ${o.session}: não há mais lugares.`);
      return;
    }
    const key = `b|${o.key}|${t.id}`;
    const cur = cart.find((i) => i.key === key);
    add({
      key,
      title: `${o.productName} · ${t.name} · ${o.session}`,
      unitCents: t.priceCents,
      max: left == null ? null : (cur?.qty ?? 0) + Math.floor(left / t.seats),
      line: { kind: "bilhete", productSlug: o.productSlug, session: o.session, ticketTypeId: t.id, qty: 1 },
    });
  }

  function addShop(p: PosShopOption) {
    add({
      key: `l|${p.key}`,
      title: p.name,
      unitCents: p.priceCents,
      max: p.stock,
      line: { kind: "loja", productId: p.productId, variantId: p.variantId, qty: 1 },
    });
  }

  const shopFiltered = useMemo(() => {
    const s = q.trim().toLowerCase();
    if (!s) return shopOptions;
    return shopOptions.filter((p) => p.name.toLowerCase().includes(s) || p.sku?.toLowerCase() === s || p.ean === s);
  }, [q, shopOptions]);

  /** Leitor de código de barras: escreve o código e Enter. */
  function onSearchKey(e: React.KeyboardEvent<HTMLInputElement>) {
    if (e.key !== "Enter") return;
    e.preventDefault();
    const s = q.trim().toLowerCase();
    const hit = shopOptions.find((p) => p.ean === s || p.sku?.toLowerCase() === s);
    if (hit) {
      addShop(hit);
      setQ("");
    } else if (shopFiltered.length === 1) {
      addShop(shopFiltered[0]);
      setQ("");
    }
  }

  function submit() {
    setError(null);
    if (!cart.length) return setError("O cesto está vazio.");
    if (method === "numerario" && cash && (cashCents == null || cashCents < total)) return setError("O valor entregue é inferior ao total.");
    start(async () => {
      const r = await submitPosSale({
        lines: cart.map((i) => i.line),
        method,
        cashGivenCents: method === "numerario" && cashCents != null ? cashCents : null,
        buyerName: buyer.name,
        buyerNif: buyer.nif,
        buyerEmail: buyer.email,
      });
      if (r.error) return setError(r.error);
      router.push(`/backoffice/caixa/vendas/${r.id}?nova=1`);
    });
  }

  return (
    <div className="bo-pos">
      <section className="bo-pos-catalog">
        <div className="bo-tabs" role="tablist">
          <button aria-selected={tab === "bilhetes"} className={`bo-btn-sm ${tab === "bilhetes" ? "on" : ""}`} onClick={() => setTab("bilhetes")} role="tab" type="button">
            Bilhetes de hoje
          </button>
          <button aria-selected={tab === "loja"} className={`bo-btn-sm ${tab === "loja" ? "on" : ""}`} onClick={() => setTab("loja")} role="tab" type="button">
            Loja
          </button>
        </div>

        {tab === "bilhetes" &&
          (ticketOptions.length ? (
            <div className="bo-pos-sessions">
              {ticketOptions.map((o) => {
                const left = o.seatsLeft == null ? null : o.seatsLeft - seatsInCart(o.key, o);
                return (
                  <div className="bo-pos-session" key={o.key}>
                    <div className="bo-pos-session-head">
                      <strong>{o.productName}</strong>
                      <span>
                        {o.session}
                        {left != null && <em className={left <= 0 ? "bad" : ""}> · {left} lugares</em>}
                      </span>
                    </div>
                    <div className="bo-pos-buttons">
                      {o.types.map((t) => (
                        <button className="bo-pos-btn" disabled={left != null && left < t.seats} key={t.id} onClick={() => addTicket(o, t)} type="button">
                          <span>{t.name}</span>
                          <b>{t.priceCents ? eur(t.priceCents) : "Gratuito"}</b>
                        </button>
                      ))}
                    </div>
                  </div>
                );
              })}
            </div>
          ) : (
            <p className="bo-muted">Hoje já não há sessões à venda.</p>
          ))}

        {tab === "loja" && (
          <>
            <input
              aria-label="Procurar produto ou ler código de barras"
              autoFocus
              className="bo-search bo-pos-search"
              onChange={(e) => setQ(e.target.value)}
              onKeyDown={onSearchKey}
              placeholder="Procurar ou ler código de barras…"
              ref={searchRef}
              value={q}
            />
            <div className="bo-pos-buttons grid">
              {shopFiltered.map((p) => {
                const inCart = cart.find((i) => i.key === `l|${p.key}`)?.qty ?? 0;
                const left = p.stock - inCart;
                return (
                  <button className="bo-pos-btn has-img" disabled={left <= 0} key={p.key} onClick={() => addShop(p)} type="button">
                    {p.image ? <img alt="" className="bo-pos-img" loading="lazy" src={p.image} /> : <i aria-hidden="true" className="bo-pos-img" />}
                    <span>{p.name}</span>
                    <b>{eur(p.priceCents)}</b>
                    <small className={left <= 0 ? "bad" : ""}>{left <= 0 ? "Sem stock" : `${left} em stock`}</small>
                  </button>
                );
              })}
              {!shopFiltered.length && <p className="bo-muted">Nenhum produto encontrado.</p>}
            </div>
          </>
        )}
      </section>

      <aside className="bo-pos-cart" aria-label="Cesto">
        <h2 className="bo-h2">Venda</h2>
        {cart.length ? (
          <ul className="bo-pos-lines">
            {cart.map((i) => (
              <li key={i.key}>
                <span className="t">{i.title}</span>
                <span className="q">
                  <button aria-label="Menos um" className="bo-icon-btn" onClick={() => setQty(i.key, i.qty - 1)} type="button">
                    −
                  </button>
                  <b>{i.qty}</b>
                  <button aria-label="Mais um" className="bo-icon-btn" disabled={i.max != null && i.qty >= i.max} onClick={() => setQty(i.key, i.qty + 1)} type="button">
                    +
                  </button>
                </span>
                <span className="v">{eur(i.qty * i.unitCents)}</span>
              </li>
            ))}
          </ul>
        ) : (
          <p className="bo-muted">Escolha bilhetes ou produtos.</p>
        )}

        <div className="bo-pos-total">
          <span>Total</span>
          <strong>{eur(total)}</strong>
        </div>

        <fieldset className="bo-pos-methods">
          <legend>Pagamento</legend>
          {METHODS.map((m) => (
            <label className={method === m.value ? "on" : ""} key={m.value}>
              <input checked={method === m.value} name="method" onChange={() => setMethod(m.value)} type="radio" value={m.value} />
              {m.label}
            </label>
          ))}
        </fieldset>

        {method === "numerario" && (
          <div className="bo-form-row">
            <label>
              Entregue (€)
              <input inputMode="decimal" onChange={(e) => setCash(e.target.value)} placeholder={(total / 100).toFixed(2).replace(".", ",")} value={cash} />
            </label>
            <label>
              Troco
              <output className={change != null && change < 0 ? "bad" : ""}>{change != null ? eur(Math.max(change, 0)) : "—"}</output>
            </label>
          </div>
        )}
        {method === "cartao" && <p className="bo-muted">Escreva {eur(total)} no terminal (TPA) e confirme aqui depois de aprovado.</p>}

        <details className="bo-pos-buyer">
          <summary>Fatura com NIF ou por email</summary>
          <label>
            NIF
            <input inputMode="numeric" maxLength={9} onChange={(e) => setBuyer({ ...buyer, nif: e.target.value })} value={buyer.nif} />
          </label>
          <label>
            Nome
            <input maxLength={120} onChange={(e) => setBuyer({ ...buyer, name: e.target.value })} value={buyer.name} />
          </label>
          <label>
            Email <small className="bo-muted">a fatura segue por email</small>
            <input onChange={(e) => setBuyer({ ...buyer, email: e.target.value })} type="email" value={buyer.email} />
          </label>
        </details>

        {!invoicing && <p className="bo-msg warn">O Vendus ainda não está ligado: a venda fica registada sem fatura.</p>}
        {error && (
          <p className="bo-msg bad" role="alert">
            {error}
          </p>
        )}
        <button className="btn btn-az bo-pos-submit" disabled={pending || !cart.length} onClick={submit} type="button">
          {pending ? "A registar…" : `Confirmar venda · ${eur(total)}`}
        </button>
        {cart.length > 0 && (
          <button className="bo-btn-sm" disabled={pending} onClick={() => setCart([])} type="button">
            Limpar
          </button>
        )}
      </aside>
    </div>
  );
}
