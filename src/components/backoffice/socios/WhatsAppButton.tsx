"use client";

import { useState } from "react";
import { whatsappQuotaLink } from "@/lib/backoffice/socios-actions";

/**
 * Abre o WhatsApp (app ou web) com a mensagem da quota e o link pessoal de pagamento
 * já escritos. A janela abre logo no clique (senão o browser bloqueia-a) e recebe o
 * endereço quando o link estiver criado.
 */
export function WhatsAppButton({ memberId, compact }: { memberId: string; compact?: boolean }) {
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);
  return (
    <span className="bo-wa">
      <button
        className="bo-btn-sm bo-wa-btn"
        disabled={pending}
        type="button"
        onClick={async () => {
          setError(null);
          setPending(true);
          const w = window.open("", "_blank");
          try {
            const r = await whatsappQuotaLink(memberId);
            if (r.url) {
              if (w) w.location.href = r.url;
              else window.location.href = r.url;
            } else {
              w?.close();
              setError(r.error ?? "Não foi possível criar a mensagem.");
            }
          } catch {
            w?.close();
            setError("Não foi possível criar a mensagem.");
          }
          setPending(false);
        }}
      >
        <svg aria-hidden="true" height="14" viewBox="0 0 24 24" width="14">
          <path
            d="M12 2a10 10 0 0 0-8.6 15.1L2 22l5-1.3A10 10 0 1 0 12 2Zm0 18.2c-1.6 0-3.1-.4-4.4-1.2l-.3-.2-3 .8.8-2.9-.2-.3A8.2 8.2 0 1 1 12 20.2Zm4.5-6.1c-.2-.1-1.5-.7-1.7-.8-.2-.1-.4-.1-.6.1l-.8 1c-.1.2-.3.2-.5.1a6.7 6.7 0 0 1-3.3-2.9c-.3-.4.2-.4.7-1.3.1-.2 0-.3 0-.4l-.8-1.8c-.2-.5-.4-.4-.6-.4h-.5a1 1 0 0 0-.7.3 3 3 0 0 0-.9 2.2 5.2 5.2 0 0 0 1.1 2.8 11.9 11.9 0 0 0 4.6 4c1.7.7 2.3.8 3.2.6a2.7 2.7 0 0 0 1.8-1.2 2.2 2.2 0 0 0 .1-1.3c0-.1-.2-.2-.4-.3Z"
            fill="currentColor"
          />
        </svg>
        {pending ? "A preparar…" : compact ? "WhatsApp" : "Enviar link por WhatsApp"}
      </button>
      {error && (
        <span className="bo-msg bad" role="alert">
          {error}
        </span>
      )}
    </span>
  );
}
