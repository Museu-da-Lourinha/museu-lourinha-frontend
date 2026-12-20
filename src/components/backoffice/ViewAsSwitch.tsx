"use client";

import { useTransition } from "react";
import { Select } from "@/components/backoffice/Select";

/**
 * "Ver como" (só contas de Desenvolvimento): ver e usar o backoffice como a
 * Administração ou como uma pessoa concreta (com as permissões dela).
 */
export function ViewAsSwitch({
  current,
  people,
  setViewAs,
}: {
  /** "developer", "admin" ou "u:<id>". */
  current: string;
  people: { id: string; name: string }[];
  setViewAs: (view: string) => Promise<void>;
}) {
  const [pending, start] = useTransition();
  return (
    <div className="bo-viewas" aria-busy={pending}>
      <span id="bo-viewas-l">Ver como</span>
      <Select
        aria-label="Ver o backoffice como"
        name="viewAs"
        onChange={(v) => v !== current && start(() => setViewAs(v))}
        options={[
          { value: "developer", label: "Desenvolvimento (eu)" },
          { value: "admin", label: "Administração" },
          ...people.map((p) => ({ value: `u:${p.id}`, label: p.name })),
        ]}
        value={current}
      />
    </div>
  );
}
