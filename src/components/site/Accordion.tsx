"use client";

import { useState, type ReactNode } from "react";

/** Acordeão (.acc), como no protótipo: o botão abre/fecha o .body. */
export function Accordion({ title, children }: { title: ReactNode; children: ReactNode }) {
  const [open, setOpen] = useState(false);
  return (
    <div className={`acc${open ? " open" : ""}`}>
      <button type="button" aria-expanded={open} onClick={() => setOpen((o) => !o)}>
        {title}
        <span className="pm" />
      </button>
      <div className="body">
        <div>{children}</div>
      </div>
    </div>
  );
}
