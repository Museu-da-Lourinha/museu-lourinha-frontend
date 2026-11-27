"use client";

import { useEffect, useState, type ReactNode } from "react";
import { useLocale } from "next-intl";
import { lisbonNow, museumStatus, type MuseumStatus } from "@/lib/museum-hours";

/**
 * O estado depende da hora, por isso só é calculado no browser:
 * o HTML do servidor mostra o texto por omissão (como no protótipo)
 * e é atualizado depois da hidratação.
 */
type ClientStatus = MuseumStatus & { weekday: number };

function useMuseumStatus(): ClientStatus | null {
  const locale = useLocale();
  const [st, setSt] = useState<ClientStatus | null>(null);
  useEffect(() => {
    const update = () => {
      const now = lisbonNow();
      // weekday: 0 = segunda … 6 = domingo
      setSt({ ...museumStatus(locale, now), weekday: (now.getDay() + 6) % 7 });
    };
    update();
    const id = window.setInterval(update, 60_000);
    return () => window.clearInterval(id);
  }, [locale]);
  return st;
}

/** Bloco "Hoje · Aberto agora" (equivalente a [data-status]). */
export function StatusBlock({
  label,
  fallbackTitle,
  fallbackSub,
  className = "vb",
}: {
  label: ReactNode;
  fallbackTitle: string;
  fallbackSub: string;
  className?: string;
}) {
  const st = useMuseumStatus();
  return (
    <div className={`${className}${st && !st.open ? " closed" : ""}`} data-status="">
      <span className="k">{label}</span>
      <span className="v status">
        <i />
        <span data-status-t="">{st?.title ?? fallbackTitle}</span>
      </span>
      <span className="s" data-status-s="">
        {st?.sub ?? fallbackSub}
      </span>
    </div>
  );
}

/** Barras da semana (S T Q Q S S D): segunda "off" fora do verão, dia atual "today". */
export function WeekBar({ days }: { days: string[] }) {
  const st = useMuseumStatus();
  const today = st?.weekday ?? -1;
  return (
    <div className="week">
      {days.map((d, k) => {
        const cls = [k === 0 && st && !st.summer ? "off" : "", k === today ? "today" : ""].filter(Boolean).join(" ");
        return (
          <span key={k} className={cls || undefined}>
            {d}
          </span>
        );
      })}
    </div>
  );
}
