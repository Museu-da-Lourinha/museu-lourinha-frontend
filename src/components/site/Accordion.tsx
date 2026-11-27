"use client";

import { useState, type ReactNode } from "react";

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

/** Acordeão (.acc), como no protótipo: o botão abre/fecha o .body. */
export function Accordion({ title, titleHtml, bodyClassName, bodyHtml, children }: Props) {
  const [open, setOpen] = useState(false);
  const toggle = () => setOpen((o) => !o);
  return (
    <div className={`acc${open ? " open" : ""}`}>
      {titleHtml !== undefined ? (
        <button
          type="button"
          aria-expanded={open}
          onClick={toggle}
          dangerouslySetInnerHTML={{ __html: `${titleHtml}<span class="pm"></span>` }}
        />
      ) : (
        <button type="button" aria-expanded={open} onClick={toggle}>
          {title}
          <span className="pm" />
        </button>
      )}
      <div className="body">
        {bodyHtml !== undefined ? (
          <div className={bodyClassName || undefined} dangerouslySetInnerHTML={{ __html: bodyHtml }} />
        ) : (
          <div className={bodyClassName || undefined}>{children}</div>
        )}
      </div>
    </div>
  );
}
