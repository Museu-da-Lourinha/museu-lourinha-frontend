"use client";

import { useId, useState, type ReactNode } from "react";

type Props = {
  title?: ReactNode;
  /** Título em HTML (conteúdo extraído do protótipo, ex.: com <span class="soon">). */
  titleHtml?: string;
  /** Classe do <div> interior do .body (ex.: "split w"). */
  bodyClassName?: string;
  /** Corpo em HTML (conteúdo extraído do protótipo); alternativa a `children`. */
  bodyHtml?: string;
  children?: ReactNode;
};

/**
 * Acordeão (.acc), como no protótipo: o botão abre/fecha o .body.
 * Fechado, o corpo fica inerte: o Tab não entra nas ligações escondidas.
 */
export function Accordion({ title, titleHtml, bodyClassName, bodyHtml, children }: Props) {
  const [open, setOpen] = useState(false);
  const id = useId();
  const toggle = () => setOpen((o) => !o);
  const btn = { type: "button" as const, "aria-expanded": open, "aria-controls": id, onClick: toggle };
  return (
    <div className={`acc${open ? " open" : ""}`}>
      {titleHtml !== undefined ? (
        <button {...btn} dangerouslySetInnerHTML={{ __html: `${titleHtml}<span class="pm" aria-hidden="true"></span>` }} />
      ) : (
        <button {...btn}>
          {title}
          <span className="pm" aria-hidden="true" />
        </button>
      )}
      <div className="body" id={id} inert={!open}>
        {bodyHtml !== undefined ? (
          <div className={bodyClassName || undefined} dangerouslySetInnerHTML={{ __html: bodyHtml }} />
        ) : (
          <div className={bodyClassName || undefined}>{children}</div>
        )}
      </div>
    </div>
  );
}
