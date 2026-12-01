/* eslint-disable @next/next/no-img-element */
"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState } from "react";
import type { NavGroup } from "@/lib/backoffice/nav";

type Props = {
  groups: NavGroup[];
  user: { name: string; role: string };
  signOut: () => Promise<void>;
};

/** Menu lateral por temas. No telemóvel abre por cima, com o botão "Menu". */
export function Sidebar({ groups, user, signOut }: Props) {
  const path = usePathname();
  const [open, setOpen] = useState(false);
  // O item ativo é o de href mais comprido que corresponde ao caminho atual.
  const all = groups.flatMap((g) => g.items.map((i) => i.href));
  const active = all.filter((h) => path === h || path.startsWith(`${h}/`)).sort((a, b) => b.length - a.length)[0];

  return (
    <>
      <div className="bo-mobilebar">
        <Link className="bo-brand" href="/backoffice">
          <img alt="Museu da Lourinhã" src="/img/logo-branco.png" width={96} />
        </Link>
        <button aria-controls="bo-side" aria-expanded={open} onClick={() => setOpen((o) => !o)} type="button">
          {open ? "Fechar" : "Menu"}
        </button>
      </div>
      <aside className={`bo-side${open ? " open" : ""}`} id="bo-side">
        <Link className="bo-brand" href="/backoffice" onClick={() => setOpen(false)}>
          <img alt="Museu da Lourinhã" src="/img/logo-branco.png" width={120} />
          <span>Backoffice</span>
        </Link>
        <nav aria-label="Backoffice">
          <Link aria-current={path === "/backoffice" ? "page" : undefined} className={`bo-side-home${path === "/backoffice" ? " on" : ""}`} href="/backoffice" onClick={() => setOpen(false)}>
            Início
          </Link>
          {groups.map((g) => (
            <div key={g.key} className="bo-side-group">
              <span className="bo-side-title">{g.label}</span>
              <ul>
                {g.items.map((i) => (
                  <li key={i.href}>
                    <Link
                      aria-current={i.href === active ? "page" : undefined}
                      className={i.href === active ? "on" : undefined}
                      href={i.href}
                      onClick={() => setOpen(false)}
                    >
                      {i.label}
                    </Link>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </nav>
        <div className="bo-side-user">
          <span>
            {user.name}
            <small>{user.role}</small>
          </span>
          <form action={signOut}>
            <button type="submit">Sair</button>
          </form>
        </div>
      </aside>
      {open && <button aria-label="Fechar menu" className="bo-side-backdrop" onClick={() => setOpen(false)} type="button" />}
    </>
  );
}
