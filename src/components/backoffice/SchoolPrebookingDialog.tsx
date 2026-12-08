"use client";

import { useRef, useState } from "react";
import { SchoolPrebookingForm } from "@/components/backoffice/SchoolPrebookingForm";

/** Botão "Nova pré-reserva" que abre o formulário num modal (<dialog> nativo). */
export function SchoolPrebookingDialog({ activities, minDate }: { activities: string[]; minDate: string }) {
  const ref = useRef<HTMLDialogElement>(null);
  // Cada abertura monta o formulário de novo (sem mensagens nem valores antigos).
  const [round, setRound] = useState(0);
  return (
    <>
      <button
        className="btn btn-az"
        type="button"
        aria-haspopup="dialog"
        onClick={() => {
          setRound((n) => n + 1);
          ref.current?.showModal();
        }}
      >
        + Nova pré-reserva
      </button>
      <dialog
        ref={ref}
        className="bo-modal"
        aria-labelledby="pre-title"
        onClick={(e) => e.target === ref.current && ref.current?.close()}
      >
        <div className="bo-modal-in">
          <div className="bo-modal-head">
            <h2 className="bo-h2" id="pre-title">
              Nova pré-reserva
            </h2>
            <button type="button" className="bo-modal-x" aria-label="Fechar" onClick={() => ref.current?.close()}>
              <svg aria-hidden="true" fill="none" height="20" viewBox="0 0 24 24" width="20">
                <path d="M6 6l12 12M18 6L6 18" stroke="currentColor" strokeLinecap="round" strokeWidth="2" />
              </svg>
            </button>
          </div>
          <SchoolPrebookingForm key={round} activities={activities} minDate={minDate} onDone={() => ref.current?.close()} />
        </div>
      </dialog>
    </>
  );
}
