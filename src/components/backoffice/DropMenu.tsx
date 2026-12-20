"use client";

import { useEffect, useRef, useState } from "react";

/**
 * Menu "Gerir" de uma linha: botão que abre uma lista de opções por cima da página.
 * Fecha ao escolher, ao clicar fora ou com Escape. As opções são links ou formulários
 * (ações do servidor) passados como children.
 */
export function DropMenu({ label, children }: { label: string; children: React.ReactNode }) {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const onDown = (e: PointerEvent) => {
      if (!ref.current?.contains(e.target as Node)) setOpen(false);
    };
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    document.addEventListener("pointerdown", onDown);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("pointerdown", onDown);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);

  return (
    <div className="bo-dropmenu" ref={ref}>
      <button aria-expanded={open} aria-haspopup="menu" className="bo-dropmenu-btn" onClick={() => setOpen((o) => !o)} type="button">
        {label}
      </button>
      {/* Fica sempre no DOM (só escondida): se a lista saísse ao clicar, o formulário da
          opção escolhida desaparecia antes de ser enviado e a ação não corria. */}
      <div className="bo-dropmenu-list" hidden={!open} role="menu" onClick={() => setOpen(false)}>
        {children}
      </div>
    </div>
  );
}
