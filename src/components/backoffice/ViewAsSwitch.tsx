"use client";

import { useTransition } from "react";
import type { Role } from "@/lib/auth/session";

const OPTIONS: { value: Role; label: string }[] = [
  { value: "developer", label: "Desenv." },
  { value: "admin", label: "Admin." },
  { value: "user", label: "Receção" },
];

/** "Ver como" (só contas de Desenvolvimento): muda o papel com que o backoffice se comporta. */
export function ViewAsSwitch({ current, setViewAs }: { current: Role; setViewAs: (role: Role) => Promise<void> }) {
  const [pending, start] = useTransition();
  return (
    <div aria-label="Ver o backoffice como" className="bo-viewas" role="group">
      <span>Ver como</span>
      <div>
        {OPTIONS.map((o) => (
          <button
            aria-pressed={o.value === current}
            disabled={pending}
            key={o.value}
            onClick={() => o.value !== current && start(() => setViewAs(o.value))}
            type="button"
          >
            {o.label}
          </button>
        ))}
      </div>
    </div>
  );
}
