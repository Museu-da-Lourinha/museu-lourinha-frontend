/* eslint-disable @next/next/no-img-element */
"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { useLocale, useTranslations } from "next-intl";
import { Link } from "@/i18n/navigation";
import { ROUTES } from "@/data/navigation";
import { clearCart, setCartQty, useCart } from "@/lib/shop/cart-client";
import { PT_POSTAL, type Delivery, type Quote, type QuoteLine } from "@/lib/shop/checkout";

type Country = { code: string; name: string };

const eur = (cents: number, locale: string) =>
  new Intl.NumberFormat(locale === "en" ? "en-IE" : "pt-PT", { style: "currency", currency: "EUR" }).format(cents / 100);
const txt = (t: { pt: string; en: string | null }, locale: string) => (locale === "en" && t.en ? t.en : t.pt);
const validNifFormat = (v: string) => /^\d{9}$/.test(v.replace(/\s/g, ""));

/** Carrinho e checkout numa só página: linhas, entrega, dados, resumo e pagamento. */
export function Checkout({ countries, invoiceAuto }: { countries: Country[]; invoiceAuto: boolean }) {
  const t = useTranslations("Loja.checkout");
  const locale = useLocale();
  const items = useCart();
  const [chosen, setDelivery] = useState<Delivery>("envio");
  const [buyer, setBuyer] = useState({ name: "", email: "", phone: "", nif: "" });
  const [addr, setAddr] = useState({ name: "", address: "", address2: "", postalCode: "", city: "", country: "PT" });
  const [adult, setAdult] = useState(false);
  const [terms, setTerms] = useState(false);
  const [note, setNote] = useState("");
  const [quote, setQuote] = useState<Quote | null>(null);
  const [loading, setLoading] = useState(true);
  const [submitted, setSubmitted] = useState(false);
  const [sending, setSending] = useState(false);
  const [serverErrors, setServerErrors] = useState<string[]>([]);
  const seq = useRef(0);
  // Artigos só para levantamento: a entrega fica "levantamento" sem escolha.
  const pickupOnly = !!quote?.pickupOnly;
  const delivery: Delivery = pickupOnly ? "levantamento" : chosen;

  // Orçamento no servidor sempre que o carrinho, a entrega ou a morada mudam.
  const quoteKey = JSON.stringify([items, delivery, addr.country, addr.postalCode]);
  useEffect(() => {
    const my = ++seq.current;
    const timer = setTimeout(async () => {
      if (!items.length) {
        setQuote(null);
        setLoading(false);
        return;
      }
      try {
        const res = await fetch("/api/loja/quote", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ items, delivery, country: addr.country, postalCode: addr.postalCode || undefined }),
        });
        if (my === seq.current && res.ok) setQuote(await res.json());
      } finally {
        if (my === seq.current) setLoading(false);
      }
    }, 250);
    return () => clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [quoteKey]);

  const lines = quote?.lines ?? [];
  const lineError = (l: QuoteLine) => quote?.errors.find((e) => "key" in e && e.key === l.key);
  const unavailable = quote?.errors.filter((e) => e.code === "unavailable") ?? [];
  const alcohol = !!quote?.alcohol;

  const ship = quote?.shipping;
  const isPT = addr.country === "PT";

  // Validação no browser (o servidor volta a validar tudo).
  const bad = useMemo(() => {
    const b: Record<string, string> = {};
    if (!buyer.name.trim()) b.name = t("errors.name");
    if (!/^\S+@\S+\.\S+$/.test(buyer.email.trim())) b.email = t("errors.email");
    if (buyer.nif.trim() && !validNifFormat(buyer.nif)) b.nif = t("errors.nif");
    if (delivery === "envio") {
      if (!buyer.phone.trim()) b.phone = t("errors.phone");
      if (!addr.name.trim()) b.shipName = t("errors.shipName");
      if (!addr.address.trim()) b.address = t("errors.address");
      if (!addr.postalCode.trim() || (isPT && !PT_POSTAL.test(addr.postalCode.trim()))) b.postalCode = t("errors.postalCode");
      if (!addr.city.trim()) b.city = t("errors.city");
    }
    if (alcohol && !adult) b.adult = t("errors.adult");
    if (!terms) b.terms = t("errors.terms");
    return b;
  }, [buyer, addr, delivery, isPT, alcohol, adult, terms, t]);

  // "need-address": os campos da morada já dizem o que falta.
  const shipProblem = ship && !ship.ok && ship.problem !== "need-address" ? t(`shipProblem.${ship.problem}`) : null;
  const blocking = !quote || quote.errors.length > 0 || !ship?.ok;
  const allErrors = [...Object.values(bad), ...(shipProblem ? [shipProblem] : []), ...(quote?.errors.length ? [t("errors.fixCart")] : []), ...serverErrors];

  const invalid = (k: string) => (submitted && bad[k] ? { "aria-invalid": true as const, "aria-describedby": "co-errors" } : {});

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setSubmitted(true);
    setServerErrors([]);
    if (Object.keys(bad).length || blocking) {
      requestAnimationFrame(() => document.getElementById("co-errors")?.focus());
      return;
    }
    setSending(true);
    try {
      const res = await fetch("/api/loja/orders", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          items,
          delivery,
          buyer,
          address: delivery === "envio" ? addr : undefined,
          adult: alcohol ? adult : undefined,
          note: note.trim() || undefined,
          terms: true,
          locale,
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (res.ok && data.redirectUrl) {
        clearCart();
        window.location.href = data.redirectUrl;
        return;
      }
      const errs: string[] = (data.errors ?? []).map((er: { code: string; left?: number; problem?: string }) =>
        er.code === "stock"
          ? t("errors.stock", { n: er.left ?? 0 })
          : er.code === "shipping"
            ? t(`shipProblem.${er.problem}`)
            : er.code === "too-many-pending"
              ? t("errors.tooManyPending")
              : er.code === "adult"
                ? t("errors.adult")
                : er.code === "unavailable"
                  ? t("errors.unavailable")
                  : t("errors.generic"),
      );
      setServerErrors(errs.length ? errs : [t("errors.payError")]);
      requestAnimationFrame(() => document.getElementById("co-errors")?.focus());
    } catch {
      setServerErrors([t("errors.payError")]);
    } finally {
      setSending(false);
    }
  }

  if (!loading && !items.length)
    return (
      <div className="co-empty">
        <p>{t("empty")}</p>
        <Link className="btn btn-az" href={ROUTES.loja}>
          {t("continue")}
        </Link>
      </div>
    );

  return (
    <form className="co" noValidate onSubmit={submit}>
      <div className="co-main">
        <section aria-labelledby="co-cart" className="co-block">
          <h2 className="co-h" id="co-cart">
            {t("cart")}
          </h2>
          {loading && !quote ? (
            <p className="bk-hint">{t("loading")}</p>
          ) : (
            <ul className="co-lines">
              {lines.map((l) => {
                const err = lineError(l);
                return (
                  <li key={l.key}>
                    <Link className="co-img" href={`${ROUTES.loja}/produto/${l.slug}`} tabIndex={-1}>
                      {l.image ? <img alt="" src={l.image} /> : <span />}
                    </Link>
                    <div className="co-info">
                      <Link href={`${ROUTES.loja}/produto/${l.slug}`}>
                        <strong>{txt(l.name, locale)}</strong>
                      </Link>
                      {l.variant && <small>{txt(l.variant, locale)}</small>}
                      <small>{eur(l.unitCents, locale)}</small>
                      {l.alcohol && <small className="co-flag">{t("alcoholFlag")}</small>}
                      {l.pickupOnly && <small className="co-flag">{t("pickupOnlyFlag")}</small>}
                      {err?.code === "stock" && (
                        <small className="co-bad" role="status">
                          {err.left ? t("errors.stock", { n: err.left }) : t("errors.soldOut")}
                        </small>
                      )}
                    </div>
                    <div aria-label={t("qty")} className="bk-qty" role="group">
                      <button aria-label={t("less")} onClick={() => setCartQty(l.key, l.qty - 1)} type="button">
                        −
                      </button>
                      <output aria-live="polite">{l.qty}</output>
                      <button aria-label={t("more")} disabled={l.qty >= l.stock} onClick={() => setCartQty(l.key, l.qty + 1)} type="button">
                        +
                      </button>
                    </div>
                    <span className="co-price">{eur(l.totalCents, locale)}</span>
                    <button className="co-remove" onClick={() => setCartQty(l.key, 0)} type="button">
                      {t("remove")}
                    </button>
                  </li>
                );
              })}
              {unavailable.map((u) => (
                <li className="co-gone" key={"key" in u ? u.key : "x"}>
                  <span>{t("errors.unavailable")}</span>
                  <button className="co-remove" onClick={() => "key" in u && setCartQty(u.key, 0)} type="button">
                    {t("remove")}
                  </button>
                </li>
              ))}
            </ul>
          )}
        </section>

        <fieldset className="bk-step co-block">
          <legend className="bk-label">
            <span>1</span> {t("delivery")}
          </legend>
          <div className="co-options">
            <label className={delivery === "envio" ? "on" : undefined}>
              <input checked={delivery === "envio"} disabled={pickupOnly} name="delivery" onChange={() => setDelivery("envio")} type="radio" />
              <span>
                <strong>{t("ship")}</strong>
                <small>{pickupOnly ? t("shipBlocked") : t("shipHint")}</small>
              </span>
            </label>
            <label className={delivery === "levantamento" ? "on" : undefined}>
              <input checked={delivery === "levantamento"} name="delivery" onChange={() => setDelivery("levantamento")} type="radio" />
              <span>
                <strong>{t("pickup")}</strong>
                <small>{t("pickupHint")}</small>
              </span>
            </label>
          </div>
        </fieldset>

        <fieldset className="bk-step co-block">
          <legend className="bk-label">
            <span>2</span> {t("buyer")}
          </legend>
          <div className="bk-grid co-grid">
            <label>
              {t("name")} *
              <input
                autoComplete="name"
                {...invalid("name")}
                onBlur={() => !addr.name.trim() && buyer.name.trim() && setAddr((a) => ({ ...a, name: buyer.name.trim() }))}
                onChange={(e) => setBuyer({ ...buyer, name: e.target.value })}
                value={buyer.name}
              />
            </label>
            <label>
              {t("email")} *
              <input autoComplete="email" type="email" {...invalid("email")} onChange={(e) => setBuyer({ ...buyer, email: e.target.value })} value={buyer.email} />
            </label>
            <label>
              {t("phone")}
              {delivery === "envio" && " *"}
              <input autoComplete="tel" type="tel" {...invalid("phone")} onChange={(e) => setBuyer({ ...buyer, phone: e.target.value })} value={buyer.phone} />
              {delivery === "envio" && <small>{t("phoneHint")}</small>}
            </label>
            <label>
              {t("nif")}
              <input inputMode="numeric" maxLength={11} {...invalid("nif")} onChange={(e) => setBuyer({ ...buyer, nif: e.target.value })} value={buyer.nif} />
              <small>{t(invoiceAuto ? "nifHintAuto" : "nifHint")}</small>
            </label>
          </div>
        </fieldset>

        {delivery === "envio" && (
          <fieldset className="bk-step co-block">
            <legend className="bk-label">
              <span>3</span> {t("address")}
            </legend>
            <div className="bk-grid co-grid">
              <label className="wide">
                {t("shipName")} *
                <input
                  autoComplete="shipping name"
                  {...invalid("shipName")}
                  onChange={(e) => setAddr({ ...addr, name: e.target.value })}
                  value={addr.name}
                />
              </label>
              <label className="wide">
                {t("street")} *
                <input autoComplete="shipping address-line1" {...invalid("address")} onChange={(e) => setAddr({ ...addr, address: e.target.value })} value={addr.address} />
              </label>
              <label className="wide">
                {t("street2")}
                <input autoComplete="shipping address-line2" onChange={(e) => setAddr({ ...addr, address2: e.target.value })} value={addr.address2} />
              </label>
              <label>
                {t("postalCode")} *
                <input
                  autoComplete="shipping postal-code"
                  {...invalid("postalCode")}
                  onChange={(e) => setAddr({ ...addr, postalCode: e.target.value })}
                  placeholder={isPT ? "0000-000" : undefined}
                  value={addr.postalCode}
                />
              </label>
              <label>
                {t("city")} *
                <input autoComplete="shipping address-level2" {...invalid("city")} onChange={(e) => setAddr({ ...addr, city: e.target.value })} value={addr.city} />
              </label>
              <label className="wide">
                {t("country")} *
                <select autoComplete="shipping country" onChange={(e) => setAddr({ ...addr, country: e.target.value })} value={addr.country}>
                  {countries.map((c) => (
                    <option key={c.code} value={c.code}>
                      {c.name}
                    </option>
                  ))}
                </select>
                {alcohol && <small>{t("alcoholPortugal")}</small>}
              </label>
            </div>
          </fieldset>
        )}

        <fieldset className="bk-step co-block">
          <legend className="bk-label">
            <span>{delivery === "envio" ? 4 : 3}</span> {t("confirm")}
          </legend>
          <label className="co-note">
            {t("note")}
            <textarea maxLength={500} onChange={(e) => setNote(e.target.value)} rows={2} value={note} />
          </label>
          {alcohol && (
            <label className="bk-check">
              <input checked={adult} {...invalid("adult")} onChange={(e) => setAdult(e.target.checked)} type="checkbox" />
              <span>{t("adult")}</span>
            </label>
          )}
          <label className="bk-check">
            <input checked={terms} {...invalid("terms")} onChange={(e) => setTerms(e.target.checked)} type="checkbox" />
            <span>{t("terms")}</span>
          </label>
        </fieldset>
      </div>

      <aside aria-live="polite" className="co-side">
        <div className="bk-summary">
          <span className="bk-label">{t("summary")}</span>
          <ul>
            <li>
              <span>{t("items", { n: lines.reduce((s, l) => s + l.qty, 0) })}</span>
              <span>{eur(quote?.itemsCents ?? 0, locale)}</span>
            </li>
            <li>
              <span>{delivery === "envio" ? t("shipping") : t("pickup")}</span>
              <span>
                {!ship || loading
                  ? "…"
                  : ship.ok
                    ? ship.cents
                      ? eur(ship.cents, locale)
                      : t("free")
                    : delivery === "envio" && ship.problem === "need-address"
                      ? t("shipLater")
                      : "—"}
              </span>
            </li>
          </ul>
          {ship?.ok && ship.zone && <p className="bk-hint">{t("zone", { zone: txt(ship.zone, locale) })}</p>}
          {shipProblem && <p className="co-bad">{shipProblem}</p>}
          <div className="bk-total">
            <span>{t("total")}</span>
            <strong>{quote?.totalCents != null ? eur(quote.totalCents, locale) : "—"}</strong>
          </div>
          <p className="bk-pay">{t("payWith")}</p>
        </div>

        {submitted && allErrors.length > 0 && (
          <ul className="bk-errors" id="co-errors" role="alert" tabIndex={-1}>
            {[...new Set(allErrors)].map((m) => (
              <li key={m}>{m}</li>
            ))}
          </ul>
        )}

        <button aria-busy={sending} className="btn btn-az bk-submit" disabled={sending || loading} type="submit">
          {sending ? t("sending") : t("submit")}
        </button>
        <Link className="co-back" href={ROUTES.loja}>
          {t("continue")}
        </Link>
      </aside>
    </form>
  );
}
