"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { refundPosSaleAction } from "@/lib/caixa/actions";

const eur = (c: number) => (c / 100).toLocaleString("pt-PT", { style: "currency", currency: "EUR" });

type Line = { id: string; title: string; unitCents: number; left: number };

const METHODS = [
  { value: "numerario", label: "Numerário (sai da caixa)" },
  { value: "cartao", label: "Cartão (devolução no TPA)" },
  { value: "mbway", label: "MB WAY" },
] as const;

/** Devolução total ou por linhas de uma venda da receção (administração). */
export function RefundForm({ saleId, lines, saleMethod, tillOpen }: { saleId: string; lines: Line[]; saleMethod: string; tillOpen: boolean }) {
  const router = useRouter();
  const [qty, setQty] = useState<Record<string, number>>({});
  const [method, setMethod] = useState<string>(saleMethod);
  const [reason, setReason] = useState("");
  const [msg, setMsg] = useState<{ error?: string; ok?: string }>({});
  const [pending, start] = useTransition();

  const total = lines.reduce((n, l) => n + (qty[l.id] ?? 0) * l.unitCents, 0);
  const all = () => setQty(Object.fromEntries(lines.map((l) => [l.id, l.left])));

  function submit() {
    setMsg({});
    const chosen = lines.filter((l) => (qty[l.id] ?? 0) > 0).map((l) => ({ lineId: l.id, qty: qty[l.id] }));
    if (!chosen.length) return setMsg({ error: "Escolha o que é devolvido." });
    if (!reason.trim()) return setMsg({ error: "Indique o motivo." });
    start(async () => {
      const r = await refundPosSaleAction(saleId, { lines: chosen, method: method as (typeof METHODS)[number]["value"], reason });
      setMsg(r);
      if (r.ok) {
        setQty({});
        setReason("");
        router.refresh();
      }
    });
  }

  return (
    <div className="bo-form">
      <table className="bo-table">
        <thead>
          <tr>
            <th>Artigo</th>
            <th className="num">Preço</th>
            <th className="num">Devolver</th>
          </tr>
        </thead>
        <tbody>
          {lines.map((l) => (
            <tr key={l.id}>
              <td>{l.title}</td>
              <td className="num">{eur(l.unitCents)}</td>
              <td className="num">
                <input
                  aria-label={`Quantidade a devolver: ${l.title}`}
                  max={l.left}
                  min={0}
                  onChange={(e) => setQty({ ...qty, [l.id]: Math.max(0, Math.min(l.left, Number(e.target.value) || 0)) })}
                  style={{ width: 70 }}
                  type="number"
                  value={qty[l.id] ?? 0}
                />{" "}
                <small className="bo-muted">de {l.left}</small>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
      <p>
        <button className="bo-btn-sm" onClick={all} type="button">
          Devolver tudo
        </button>
      </p>
      <div className="bo-form-row">
        <label>
          Como devolve o dinheiro
          <select onChange={(e) => setMethod(e.target.value)} value={method}>
            {METHODS.map((m) => (
              <option key={m.value} value={m.value}>
                {m.label}
              </option>
            ))}
          </select>
        </label>
        <label>
          Motivo
          <input maxLength={300} onChange={(e) => setReason(e.target.value)} value={reason} />
        </label>
      </div>
      {method === "numerario" && !tillOpen && <p className="bo-msg warn">A caixa está fechada: abra a caixa para devolver em numerário.</p>}
      {method === "cartao" && total > 0 && <p className="bo-muted">Faça a devolução de {eur(total)} no TPA e confirme aqui.</p>}
      {msg.error && (
        <p className="bo-msg bad" role="alert">
          {msg.error}
        </p>
      )}
      {msg.ok && (
        <p className="bo-msg ok" role="status">
          {msg.ok}
        </p>
      )}
      <button className="bo-btn-sm bad" disabled={pending || total < 0} onClick={submit} type="button">
        {pending ? "A registar…" : `Confirmar devolução · ${eur(total)}`}
      </button>
    </div>
  );
}
