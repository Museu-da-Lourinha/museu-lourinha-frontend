"use client";

import { useActionState, useState } from "react";
import { DndContext, KeyboardSensor, PointerSensor, TouchSensor, closestCenter, useSensor, useSensors, type DragEndEvent } from "@dnd-kit/core";
import { SortableContext, arrayMove, sortableKeyboardCoordinates, useSortable, verticalListSortingStrategy } from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import type { gealBodies, GealMember } from "@/lib/db/schema";
import { saveBody } from "@/lib/backoffice/geal-actions";
import type { FormState } from "@/lib/backoffice/catalog-actions";
import { initialsOf } from "@/lib/site/initials";
import { Pair } from "./Pair";

type B = typeof gealBodies.$inferSelect;
type Row = GealMember & { key: string };

let seq = 0;
const newKey = () => `m${++seq}-${Math.random().toString(36).slice(2, 7)}`;

/** Órgão social: nome, linha "Eleitos a…" e membros (arrastar para ordenar). */
export function BodyForm({ body: b }: { body?: B }) {
  const [state, action, pending] = useActionState<FormState, FormData>(saveBody.bind(null, b?.id ?? null), {});
  const [rows, setRows] = useState<Row[]>(() => (b?.members ?? []).map((m) => ({ ...m, key: newKey() })));
  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 4 } }),
    useSensor(TouchSensor, { activationConstraint: { delay: 120, tolerance: 6 } }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates }),
  );
  const set = (key: string, patch: Partial<GealMember>) => setRows((r) => r.map((x) => (x.key === key ? { ...x, ...patch } : x)));
  const onDragEnd = (e: DragEndEvent) => {
    const { active, over } = e;
    if (!over || active.id === over.id) return;
    setRows((r) => arrayMove(r, r.findIndex((x) => x.key === active.id), r.findIndex((x) => x.key === over.id)));
  };
  const payload = JSON.stringify(rows.filter((r) => r.name.trim() || r.rolePt.trim()).map((r) => ({ name: r.name, initials: r.initials, rolePt: r.rolePt, roleEn: r.roleEn })));

  return (
    <form action={action} className="bo-form">
      <div className="bo-form-row">
        <label className="bo-check">
          <input defaultChecked={b?.active ?? true} name="active" type="checkbox" /> Visível no site
        </label>
      </div>
      <Pair label="Órgão" hint="(ex.: Direção)" values={b} name="title" />
      <Pair label="Linha por baixo do nome" hint="(ex.: Eleitos a 4 de outubro de 2024, para o triénio 2024/2027.)" values={b} name="note" />

      <div>
        <span className="bo-pair-label">
          Membros <small>arraste pela pega ⋮⋮ para mudar a ordem · iniciais vazias = calculadas a partir do nome</small>
        </span>
        <div className="bo-members-head" aria-hidden="true">
          <span />
          <span>Nome</span>
          <span>Iniciais</span>
          <span>Cargo (PT)</span>
          <span>Cargo (EN)</span>
          <span />
        </div>
        <DndContext sensors={sensors} collisionDetection={closestCenter} onDragEnd={onDragEnd}>
          <SortableContext items={rows.map((r) => r.key)} strategy={verticalListSortingStrategy}>
            <ul className="bo-members">
              {rows.map((r, i) => (
                <MemberRow key={r.key} row={r} n={i + 1} onChange={(p) => set(r.key, p)} onRemove={() => setRows((x) => x.filter((y) => y.key !== r.key))} />
              ))}
            </ul>
          </SortableContext>
        </DndContext>
        <button type="button" className="bo-btn-sm" onClick={() => setRows((r) => [...r, { key: newKey(), name: "", initials: "", rolePt: "", roleEn: "" }])}>
          + Adicionar membro
        </button>
      </div>
      <input type="hidden" name="members" value={payload} readOnly />

      {state.error && (
        <p className="bo-msg bad" role="alert">
          {state.error}
        </p>
      )}
      {state.ok && (
        <p className="bo-msg ok" role="status">
          {state.ok}
        </p>
      )}
      <div>
        <button className="btn btn-az" disabled={pending} type="submit">
          {pending ? "A guardar…" : b ? "Guardar" : "Adicionar"}
        </button>
      </div>
    </form>
  );
}

function MemberRow({ row, n, onChange, onRemove }: { row: Row; n: number; onChange: (p: Partial<GealMember>) => void; onRemove: () => void }) {
  const { attributes, listeners, setNodeRef, setActivatorNodeRef, transform, transition, isDragging } = useSortable({ id: row.key });
  return (
    <li ref={setNodeRef} className={isDragging ? "dragging" : undefined} style={{ transform: CSS.Translate.toString(transform), transition }}>
      <button ref={setActivatorNodeRef} type="button" className="bo-grip" aria-label={`Mudar a posição de ${row.name || `membro ${n}`}`} {...attributes} {...listeners}>
        <svg aria-hidden="true" viewBox="0 0 12 20" width="12" height="20">
          {[3, 10, 17].flatMap((y) => [<circle key={`a${y}`} cx="3" cy={y} r="1.7" />, <circle key={`b${y}`} cx="9" cy={y} r="1.7" />])}
        </svg>
      </button>
      <input aria-label={`Nome do membro ${n}`} value={row.name} onChange={(e) => onChange({ name: e.target.value })} placeholder="Nome" />
      <input aria-label={`Iniciais do membro ${n}`} value={row.initials ?? ""} maxLength={3} onChange={(e) => onChange({ initials: e.target.value })} placeholder={initialsOf(row.name) || "—"} />
      <input aria-label={`Cargo do membro ${n} (PT)`} value={row.rolePt} onChange={(e) => onChange({ rolePt: e.target.value })} placeholder="ex.: Presidente" />
      <input aria-label={`Cargo do membro ${n} (EN)`} value={row.roleEn ?? ""} onChange={(e) => onChange({ roleEn: e.target.value })} placeholder="ex.: Chair" />
      <button type="button" className="bo-btn-sm bad" aria-label={`Remover ${row.name || `membro ${n}`}`} onClick={onRemove}>
        ✕
      </button>
    </li>
  );
}
