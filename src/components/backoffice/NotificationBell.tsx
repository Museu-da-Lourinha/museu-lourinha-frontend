"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useId, useRef, useState } from "react";
import type { Task } from "@/lib/backoffice/tasks";

/**
 * Lista "Por fazer", lida de /api/backoffice/tarefas. Atualiza ao mudar de
 * página, ao voltar à janela e a cada minuto.
 */
export function useTasks() {
  const path = usePathname();
  const [tasks, setTasks] = useState<Task[] | null>(null);

  useEffect(() => {
    let alive = true;
    const load = () =>
      fetch("/api/backoffice/tarefas", { cache: "no-store" })
        .then((r) => (r.ok ? r.json() : null))
        .then((d: { tasks: Task[] } | null) => {
          if (alive && d) setTasks(d.tasks);
        })
        .catch(() => {});
    load();
    const timer = window.setInterval(load, 60_000);
    const onFocus = () => load();
    window.addEventListener("focus", onFocus);
    return () => {
      alive = false;
      window.clearInterval(timer);
      window.removeEventListener("focus", onFocus);
    };
  }, [path]);

  return tasks;
}

/** Sino com o número de tarefas; abre um painel com a lista e os links. */
export function NotificationBell({ tasks, onNavigate }: { tasks: Task[] | null; onNavigate?: () => void }) {
  const [open, setOpen] = useState(false);
  const wrap = useRef<HTMLDivElement>(null);
  const panelId = useId();
  const total = tasks?.length ?? 0;
  const urgent = tasks?.some((t) => t.urgent);

  useEffect(() => {
    if (!open) return;
    const onDown = (e: PointerEvent) => {
      if (!wrap.current?.contains(e.target as Node)) setOpen(false);
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpen(false);
    };
    document.addEventListener("pointerdown", onDown);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("pointerdown", onDown);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);

  const label = total ? `Por fazer: ${total} ${total === 1 ? "tarefa" : "tarefas"}` : "Por fazer: nada pendente";

  return (
    <div className="bo-bell" ref={wrap}>
      <button
        aria-controls={panelId}
        aria-expanded={open}
        aria-label={label}
        className="bo-bell-btn"
        onClick={() => setOpen((o) => !o)}
        title={label}
        type="button"
      >
        <svg aria-hidden="true" fill="none" height="22" viewBox="0 0 24 24" width="22">
          <path
            d="M6 9a6 6 0 1 1 12 0c0 4.5 1.5 6.5 2 7H4c.5-.5 2-2.5 2-7Z"
            stroke="currentColor"
            strokeLinejoin="round"
            strokeWidth="1.8"
          />
          <path d="M10 19.5a2 2 0 0 0 4 0" stroke="currentColor" strokeLinecap="round" strokeWidth="1.8" />
        </svg>
        {total > 0 && <span className={`bo-bell-n${urgent ? " urgent" : ""}`}>{total}</span>}
      </button>
      <div className="bo-bell-panel" hidden={!open} id={panelId} role="region" aria-label="Por fazer">
        <div className="bo-bell-head">Por fazer</div>
        {tasks === null ? (
          <p className="bo-bell-empty">A carregar…</p>
        ) : tasks.length === 0 ? (
          <p className="bo-bell-empty">Está tudo em dia.</p>
        ) : (
          <ul>
            {tasks.map((t) => (
              <li key={t.key}>
                <Link
                  className={t.urgent ? "urgent" : undefined}
                  href={t.href}
                  onClick={() => {
                    setOpen(false);
                    onNavigate?.();
                  }}
                >
                  <strong>{t.title}</strong>
                  {t.detail && <span>{t.detail}</span>}
                </Link>
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
}
