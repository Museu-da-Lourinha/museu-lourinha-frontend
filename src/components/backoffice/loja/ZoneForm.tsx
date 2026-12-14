"use client";

import { useActionState, useState } from "react";
import { saveShippingZone, type ZoneFormState } from "@/lib/backoffice/shop-order-actions";

type Rate = { kg: string; eur: string };
type Props = {
  zone: { id: string; namePt: string; nameEn: string; active: boolean; freeFrom: string; selected: string[]; rates: Rate[] };
  /** Só nas zonas internacionais com lista de países. `other`: já está noutra zona. */
  countries: { code: string; name: string; other: boolean }[] | null;
  rest: boolean;
};

export function ZoneForm({ zone, countries, rest }: Props) {
  const [state, action, pending] = useActionState<ZoneFormState, FormData>(saveShippingZone.bind(null, zone.id), {});
  const [rates, setRates] = useState<Rate[]>(zone.rates.length ? zone.rates : [{ kg: "", eur: "" }]);
  const [filter, setFilter] = useState("");
  const [selected, setSelected] = useState<Set<string>>(new Set(zone.selected));
  const f = filter.trim().toLowerCase();
  // Os países da zona aparecem primeiro (ordem fixa ao abrir, para não saltarem ao marcar).
  const [initial] = useState(() => new Set(zone.selected));
  const list = countries ? [...countries.filter((c) => initial.has(c.code)), ...countries.filter((c) => !initial.has(c.code))] : [];

  return (
    <form action={action} className="bo-form bo-zone-form">
      <div className="bo-form-row">
        <label>
          Nome (PT)
          <input defaultValue={zone.namePt} maxLength={80} name="namePt" required />
        </label>
        <label>
          Nome (EN)
          <input defaultValue={zone.nameEn} maxLength={80} name="nameEn" />
        </label>
        <label>
          Portes grátis a partir de (€, produtos)
          <input defaultValue={zone.freeFrom} inputMode="decimal" name="freeFrom" placeholder="vazio = nunca" />
        </label>
        <label className="bo-check">
          <input defaultChecked={zone.active} name="active" type="checkbox" /> Ativa
        </label>
      </div>

      <fieldset className="bo-zone-rates">
        <legend>Escalões de peso</legend>
        {rates.map((r, i) => (
          <div className="bo-form-row" key={i}>
            <label>
              Até (kg)
              <input
                inputMode="decimal"
                name={`rate_kg_${i}`}
                onChange={(e) => setRates(rates.map((x, j) => (j === i ? { ...x, kg: e.target.value } : x)))}
                placeholder="0,5"
                value={r.kg}
              />
            </label>
            <label>
              Preço (€)
              <input
                inputMode="decimal"
                name={`rate_eur_${i}`}
                onChange={(e) => setRates(rates.map((x, j) => (j === i ? { ...x, eur: e.target.value } : x)))}
                placeholder="4,50"
                value={r.eur}
              />
            </label>
            <button className="bo-btn-sm" onClick={() => setRates(rates.filter((_, j) => j !== i))} type="button">
              Tirar
            </button>
          </div>
        ))}
        <button className="bo-btn-sm" onClick={() => setRates([...rates, { kg: "", eur: "" }])} type="button">
          + Escalão
        </button>
      </fieldset>

      {rest && <p className="bo-muted">Esta zona serve todos os países que não estão nas outras zonas internacionais.</p>}
      {countries && (
        <fieldset className="bo-zone-countries">
          <legend>
            Países ({selected.size})
          </legend>
          <input onChange={(e) => setFilter(e.target.value)} placeholder="Procurar país…" type="search" value={filter} />
          <div className="bo-zone-list">
            {list
              .filter((c) => !f || c.name.toLowerCase().includes(f) || c.code.toLowerCase() === f || selected.has(c.code))
              .map((c) => (
                <label className={c.other ? "is-other" : undefined} key={c.code} title={c.other ? "Já está noutra zona" : undefined}>
                  <input
                    checked={selected.has(c.code)}
                    disabled={c.other && !selected.has(c.code)}
                    name="country"
                    onChange={(e) => {
                      const s = new Set(selected);
                      if (e.target.checked) s.add(c.code);
                      else s.delete(c.code);
                      setSelected(s);
                    }}
                    type="checkbox"
                    value={c.code}
                  />{" "}
                  {c.name}
                </label>
              ))}
          </div>
        </fieldset>
      )}

      <div className="bo-form-row">
        <button className="btn btn-az" disabled={pending} type="submit">
          Guardar zona
        </button>
        {state.error && <p className="bo-msg bad">{state.error}</p>}
        {state.ok && <p className="bo-msg ok">{state.ok}</p>}
      </div>
    </form>
  );
}
