"use client";

import { useRef } from "react";
import { confirmDialog } from "@/components/backoffice/confirm";

/**
 * Botão de submit que pede confirmação (modal do backoffice) antes de uma ação
 * irreversível. O botão de confirmar usa o texto do próprio botão (ex.: "Apagar").
 */
export function ConfirmButton({
  message,
  children,
  className = "bo-btn-sm bad",
  confirmLabel,
}: {
  message: string;
  children: React.ReactNode;
  className?: string;
  confirmLabel?: string;
}) {
  const confirmed = useRef(false);
  return (
    <button
      className={className}
      onClick={async (e) => {
        if (confirmed.current) {
          confirmed.current = false;
          return;
        }
        e.preventDefault();
        const btn = e.currentTarget;
        const ok = await confirmDialog(message, { confirmLabel: confirmLabel ?? (typeof children === "string" ? children : "Confirmar") });
        if (!ok) return;
        confirmed.current = true;
        btn.form?.requestSubmit(btn);
      }}
      type="submit"
    >
      {children}
    </button>
  );
}
