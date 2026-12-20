"use client";

import { useState } from "react";

type Group = { key: string; label: string; items: { perm: string; label: string }[] };
type Extra = { perm: string; label: string; hint: string };

/**
 * Escolha das áreas de uma pessoa: uma caixa por item do menu (agrupadas como no
 * menu, com uma caixa por grupo para marcar todos) e as ações sensíveis à parte.
 */
export function PermissionsForm({
  groups,
  extras,
  initial,
  preset,
  action,
}: {
  groups: Group[];
  extras: Extra[];
  initial: string[];
  preset: string[];
  action: (form: FormData) => Promise<void>;
}) {
  const [on, setOn] = useState(() => new Set(initial));
  const toggle = (perms: string[], value: boolean) =>
    setOn((prev) => {
      const next = new Set(prev);
      for (const p of perms) {
        if (value) next.add(p);
        else next.delete(p);
      }
      return next;
    });
  const visible = new Set([...groups.flatMap((g) => g.items.map((i) => i.perm)), ...extras.map((e) => e.perm)]);

  return (
    <form action={action} className="bo-perms">
      {/* Permissões de áreas escondidas neste site (ex.: loja desligada) mantêm-se. */}
      {[...on].filter((p) => !visible.has(p)).map((p) => (
        <input key={p} name="perm" type="hidden" value={p} />
      ))}
      <div className="bo-perms-tools">
        <button className="bo-btn-sm" onClick={() => setOn(new Set(preset))} type="button">
          Usar o conjunto da Receção
        </button>
        <button className="bo-btn-sm" onClick={() => toggle([...visible], true)} type="button">
          Marcar tudo
        </button>
        <button className="bo-btn-sm" onClick={() => setOn(new Set())} type="button">
          Limpar
        </button>
      </div>
      <div className="bo-perms-grid">
        {groups.map((g) => {
          const perms = g.items.map((i) => i.perm);
          const count = perms.filter((p) => on.has(p)).length;
          return (
            <fieldset className="bo-perms-group" key={g.key}>
              <legend>
                <label>
                  <input
                    checked={count === perms.length}
                    onChange={(e) => toggle(perms, e.target.checked)}
                    ref={(el) => {
                      if (el) el.indeterminate = count > 0 && count < perms.length;
                    }}
                    type="checkbox"
                  />
                  {g.label}
                </label>
              </legend>
              {perms.length > 1 &&
                g.items.map((i) => (
                  <label key={i.perm}>
                    <input checked={on.has(i.perm)} name="perm" onChange={(e) => toggle([i.perm], e.target.checked)} type="checkbox" value={i.perm} />
                    {i.label}
                  </label>
                ))}
              {perms.length === 1 && on.has(perms[0]) && <input name="perm" type="hidden" value={perms[0]} />}
            </fieldset>
          );
        })}
      </div>
      {extras.length > 0 && (
        <fieldset className="bo-perms-group bo-perms-extra">
          <legend>Ações sensíveis</legend>
          {extras.map((e) => (
            <label key={e.perm}>
              <input checked={on.has(e.perm)} name="perm" onChange={(ev) => toggle([e.perm], ev.target.checked)} type="checkbox" value={e.perm} />
              <span>
                {e.label}
                <small>{e.hint}</small>
              </span>
            </label>
          ))}
        </fieldset>
      )}
      <button className="btn btn-az" type="submit">
        Guardar acessos
      </button>
    </form>
  );
}
