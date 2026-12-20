"use client";

import { useActionState, useRef } from "react";
import { addPrebookingNote } from "@/lib/backoffice/school-visit-actions";
import type { FormState } from "@/lib/backoffice/catalog-actions";

export type NoteView = { id: string; body: string; author: string; when: string };

/** Notas internas de uma pré-reserva (mais recentes primeiro) e formulário para acrescentar. */
export function PrebookingNotes({ id, notes, canAdd = true }: { id: string; notes: NoteView[]; canAdd?: boolean }) {
  const form = useRef<HTMLFormElement>(null);
  const [state, action, pending] = useActionState<FormState, FormData>(async (prev, f) => {
    const r = await addPrebookingNote(id, prev, f);
    if (r.ok) form.current?.reset();
    return r;
  }, {});
  return (
    <div className="bo-notes">
      {canAdd && (
        <form action={action} className="bo-form" ref={form}>
          <label>
            Nova nota
            <textarea maxLength={2000} name="note" required rows={3} />
          </label>
          {state.error && (
            <p className="bo-msg bad" role="alert">
              {state.error}
            </p>
          )}
          <div className="bo-row-actions">
            <button className="btn btn-az" disabled={pending} type="submit">
              {pending ? "A guardar…" : "Acrescentar nota"}
            </button>
          </div>
        </form>
      )}
      {notes.length ? (
        <ol className="bo-notes-list">
          {notes.map((n) => (
            <li key={n.id}>
              <p className="bo-notes-meta">
                <strong>{n.author}</strong> · {n.when}
              </p>
              <p className="bo-notes-body">{n.body}</p>
            </li>
          ))}
        </ol>
      ) : (
        <p className="bo-muted">Ainda não há notas.</p>
      )}
    </div>
  );
}
