"use client";

import { useState, useTransition } from "react";
import { sendMemberAccess } from "@/lib/backoffice/socios-actions";
import type { FormState } from "@/lib/backoffice/catalog-actions";

/** Envia ao sócio o link para entrar na área de sócio. */
export function MemberAccessButton({ memberId, disabled }: { memberId: string; disabled?: boolean }) {
  const [state, setState] = useState<FormState>({});
  const [pending, start] = useTransition();
  return (
    <div className="bo-row-actions" style={{ alignItems: "center" }}>
      <button className="bo-btn-sm" disabled={disabled || pending} type="button" onClick={() => start(async () => setState(await sendMemberAccess(memberId)))}>
        {pending ? "A enviar…" : "Enviar link de acesso"}
      </button>
      {state.error && (
        <span className="bo-msg bad" role="alert">
          {state.error}
        </span>
      )}
      {state.ok && (
        <span className="bo-msg ok" role="status">
          {state.ok}
        </span>
      )}
    </div>
  );
}
