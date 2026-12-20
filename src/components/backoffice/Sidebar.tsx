/* eslint-disable @next/next/no-img-element */
"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState, useSyncExternalStore } from "react";

const MOBILE = "(max-width: 900px)";
const subscribe = (cb: () => void) => {
  const m = window.matchMedia(MOBILE);
  m.addEventListener("change", cb);
  return () => m.removeEventListener("change", cb);
};
import type { NavGroup } from "@/lib/backoffice/nav";
import {
  NotificationBell,
  useTasks,
} from "@/components/backoffice/NotificationBell";
import { ViewAsSwitch } from "@/components/backoffice/ViewAsSwitch";

type Props = {
  groups: NavGroup[];
  user: { name: string; role: string };
  signOut: () => Promise<void>;
  /** Só para contas de Desenvolvimento. */
  viewAs?: {
    current: string;
    people: { id: string; name: string }[];
    set: (view: string) => Promise<void>;
  };
};

/** Menu lateral por temas. No telemóvel abre por cima, com o botão "Menu". */
export function Sidebar({ groups, user, signOut, viewAs }: Props) {
  const path = usePathname();
  const [open, setOpen] = useState(false);
  const tasks = useTasks();
  // No telemóvel, o menu fechado fica inerte (fora do ecrã, não deve receber o Tab).
  const mobile = useSyncExternalStore(
    subscribe,
    () => window.matchMedia(MOBILE).matches,
    () => false,
  );
  // O item ativo é o de href mais comprido que corresponde ao caminho atual.
  const all = groups.flatMap((g) => g.items.map((i) => i.href));
  const active = all
    .filter((h) => path === h || path.startsWith(`${h}/`))
    .sort((a, b) => b.length - a.length)[0];
  // Grupos abrem e fecham com um clique no título. Por omissão só está aberto o da página atual.
  const [groupOpen, setGroupOpen] = useState<Record<string, boolean>>({});
  const isOpen = (g: NavGroup) =>
    groupOpen[g.key] ?? g.items.some((i) => i.href === active);
  /** Grupos de um só item, mostrados como link direto (como "Dashboard"). */
  const flatLinks = (gs: NavGroup[]) =>
    gs
      .flatMap((g) => g.items)
      .map((i) => (
        <Link
          key={i.href}
          aria-current={i.href === active ? "page" : undefined}
          className={`bo-side-home${i.href === active ? " on" : ""}`}
          href={i.href}
          onClick={() => setOpen(false)}
        >
          {i.label}
        </Link>
      ));

  return (
    <>
      <div className="bo-mobilebar">
        <Link className="bo-brand" href="/backoffice">
          <img alt="Museu da Lourinhã" src="/img/logo-branco.png" width={96} />
        </Link>
        <NotificationBell tasks={tasks} />
        <button
          aria-controls="bo-side"
          aria-expanded={open}
          onClick={() => setOpen((o) => !o)}
          type="button"
        >
          {open ? "Fechar" : "Menu"}
        </button>
      </div>
      <aside
        className={`bo-side${open ? " open" : ""}`}
        id="bo-side"
        inert={mobile && !open}
      >
        <Link
          className="bo-brand"
          href="/backoffice"
          onClick={() => setOpen(false)}
        >
          <img alt="Museu da Lourinhã" src="/img/logo-branco.png" width={120} />
          <span>Backoffice</span>
        </Link>
        {!mobile && <NotificationBell tasks={tasks} />}
        <nav aria-label="Backoffice">
          <Link
            aria-current={path === "/backoffice" ? "page" : undefined}
            className={`bo-side-home${path === "/backoffice" ? " on" : ""}`}
            href="/backoffice"
            onClick={() => setOpen(false)}
          >
            Dashboard
          </Link>
          {flatLinks(groups.filter((g) => g.flat && !g.bottom))}
          {groups
            .filter((g) => !g.flat)
            .map((g) => (
              <div
                key={g.key}
                className={`bo-side-group${isOpen(g) ? " open" : ""}`}
              >
                <button
                  aria-controls={`bo-grp-${g.key}`}
                  aria-expanded={isOpen(g)}
                  className="bo-side-title"
                  onClick={() =>
                    setGroupOpen((o) => ({ ...o, [g.key]: !isOpen(g) }))
                  }
                  type="button"
                >
                  {g.label}
                  <span aria-hidden className="bo-side-chev" />
                </button>
                <ul hidden={!isOpen(g)} id={`bo-grp-${g.key}`}>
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
          {flatLinks(groups.filter((g) => g.flat && g.bottom))}
        </nav>
        {viewAs && (
          <ViewAsSwitch
            current={viewAs.current}
            people={viewAs.people}
            setViewAs={viewAs.set}
          />
        )}
        <div className="bo-side-user">
          <span>
            {user.name}
            <small>{user.role}</small>
            <Link href="/backoffice/password">Alterar password</Link>
          </span>
          <form action={signOut}>
            <button type="submit">Sair</button>
          </form>
        </div>
      </aside>
      {open && (
        <button
          aria-label="Fechar menu"
          className="bo-side-backdrop"
          onClick={() => setOpen(false)}
          type="button"
        />
      )}
    </>
  );
}
