"use client";

import { useActionState, useRef } from "react";
import { sendSchoolVisitConfirmation } from "@/lib/backoffice/school-visit-actions";
import type { FormState } from "@/lib/backoffice/catalog-actions";

/**
 * Botão "Confirmar e enviar email": abre o email de confirmação ao professor numa
 * janela, já escrito com os dados do pedido, para a equipa rever e editar antes de enviar.
 */
export function SchoolVisitConfirmDialog({
  visitId,
  to,
  subject,
  body,
  pending: isPending,
  lastSent,
}: {
  visitId: string;
  to: string;
  subject: string;
  body: string;
  /** Pedido ainda pendente (enviar também confirma a visita). */
  pending: boolean;
  /** Último envio, já formatado (ex.: "08/12/26, 17:30 por Ana"). */
  lastSent: string | null;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  const [state, action, sending] = useActionState<FormState, FormData>(async (prev, f) => {
    const r = await sendSchoolVisitConfirmation(visitId, prev, f);
    if (r.ok) ref.current?.close();
    return r;
  }, {});

  return (
    <div className="bo-confirm-mail">
      <button className={isPending ? "btn btn-az" : "bo-btn-sm"} type="button" aria-haspopup="dialog" onClick={() => ref.current?.showModal()}>
        {isPending ? "Confirmar e enviar email" : lastSent ? "Reenviar email de confirmação" : "Enviar email de confirmação"}
      </button>
      {lastSent && <p className="bo-muted">Confirmação enviada a {lastSent}.</p>}
      {state.ok && (
        <p className="bo-msg ok" role="status">
          {state.ok}
        </p>
      )}

      <dialog ref={ref} className="bo-modal" aria-labelledby={`cm-${visitId}`} onClick={(e) => e.target === ref.current && ref.current?.close()}>
        <div className="bo-modal-in">
          <div className="bo-modal-head">
            <h2 className="bo-h2" id={`cm-${visitId}`}>
              Email de confirmação
            </h2>
            <button type="button" className="bo-modal-x" aria-label="Fechar" onClick={() => ref.current?.close()}>
              <svg aria-hidden="true" fill="none" height="20" viewBox="0 0 24 24" width="20">
                <path d="M6 6l12 12M18 6L6 18" stroke="currentColor" strokeLinecap="round" strokeWidth="2" />
              </svg>
            </button>
          </div>
          <form action={action} className="bo-form">
            <p className="bo-muted" style={{ margin: 0 }}>
              Para: <strong>{to}</strong>
            </p>
            <label>
              Assunto
              <input defaultValue={subject} maxLength={200} name="subject" required />
            </label>
            <label>
              Mensagem <small className="bo-muted">reveja e altere o que for preciso (ex.: nome do guia)</small>
              <textarea defaultValue={body} maxLength={5000} name="body" required rows={16} />
            </label>
            {state.error && (
              <p className="bo-msg bad" role="alert">
                {state.error}
              </p>
            )}
            <div className="bo-row-actions">
              <button className="btn btn-az" disabled={sending} type="submit">
                {sending ? "A enviar…" : isPending ? "Enviar e confirmar visita" : "Enviar"}
              </button>
              <button className="bo-btn-sm" type="button" onClick={() => ref.current?.close()}>
                Cancelar
              </button>
            </div>
            {isPending && <p className="bo-muted">Ao enviar, o pedido passa a &quot;Confirmada&quot;.</p>}
          </form>
        </div>
      </dialog>
    </div>
  );
}
