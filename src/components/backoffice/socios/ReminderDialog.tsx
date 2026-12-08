"use client";

import { useActionState, useRef } from "react";
import { sendQuotaReminders } from "@/lib/backoffice/socios-actions";
import type { FormState } from "@/lib/backoffice/catalog-actions";

/**
 * "Enviar lembrete": abre o email aos sócios com a quota por pagar, para rever e
 * editar. {nome}, {ano} e {valor} são trocados pelos dados de cada sócio; cada um
 * recebe também um botão "Pagar quota online" com o seu link pessoal.
 */
export function ReminderDialog({ year, count, noEmail, subject, body }: { year: number; count: number; noEmail: number; subject: string; body: string }) {
  const ref = useRef<HTMLDialogElement>(null);
  const [state, action, sending] = useActionState<FormState, FormData>(async (prev, f) => {
    const r = await sendQuotaReminders(year, prev, f);
    if (r.ok) ref.current?.close();
    return r;
  }, {});
  return (
    <div className="bo-confirm-mail" style={{ borderBottom: 0, paddingBottom: 0 }}>
      <button className="btn btn-az" disabled={!count} type="button" aria-haspopup="dialog" onClick={() => ref.current?.showModal()}>
        Enviar lembrete a {count} sócio{count === 1 ? "" : "s"}
      </button>
      {noEmail > 0 && (
        <p className="bo-muted">
          {noEmail} sócio{noEmail === 1 ? "" : "s"} com a quota em falta não {noEmail === 1 ? "tem" : "têm"} email (ou paga{noEmail === 1 ? "" : "m"} valor livre): envie-lhes o link por WhatsApp (botão na lista abaixo) ou contacte por telefone.
        </p>
      )}
      {state.ok && (
        <p className="bo-msg ok" role="status">
          {state.ok}
        </p>
      )}
      <dialog ref={ref} className="bo-modal" aria-labelledby="rem-title" onClick={(e) => e.target === ref.current && ref.current?.close()}>
        <div className="bo-modal-in">
          <div className="bo-modal-head">
            <h2 className="bo-h2" id="rem-title">
              Lembrete · quota de {year}
            </h2>
            <button type="button" className="bo-modal-x" aria-label="Fechar" onClick={() => ref.current?.close()}>
              <svg aria-hidden="true" fill="none" height="20" viewBox="0 0 24 24" width="20">
                <path d="M6 6l12 12M18 6L6 18" stroke="currentColor" strokeLinecap="round" strokeWidth="2" />
              </svg>
            </button>
          </div>
          <form action={action} className="bo-form">
            <p className="bo-muted" style={{ margin: 0 }}>
              Para: <strong>{count} sócios</strong> ativos com a quota de {year} por pagar. Use <code>{"{nome}"}</code>, <code>{"{ano}"}</code> e <code>{"{valor}"}</code> para os dados de cada um. Por baixo do texto vai o botão &quot;Pagar quota online&quot;.
            </p>
            <label>
              Assunto
              <input defaultValue={subject} maxLength={200} name="subject" required />
            </label>
            <label>
              Mensagem
              <textarea defaultValue={body} maxLength={5000} name="body" required rows={14} />
            </label>
            {state.error && (
              <p className="bo-msg bad" role="alert">
                {state.error}
              </p>
            )}
            <div className="bo-row-actions">
              <button className="btn btn-az" disabled={sending} type="submit">
                {sending ? "A enviar…" : `Enviar a ${count} sócio${count === 1 ? "" : "s"}`}
              </button>
              <button className="bo-btn-sm" type="button" onClick={() => ref.current?.close()}>
                Cancelar
              </button>
            </div>
          </form>
        </div>
      </dialog>
    </div>
  );
}
