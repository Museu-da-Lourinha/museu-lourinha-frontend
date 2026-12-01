"use client";

import { useId, useState, useTransition, type ReactNode } from "react";
import {
  DndContext,
  DragOverlay,
  KeyboardSensor,
  PointerSensor,
  TouchSensor,
  closestCenter,
  useSensor,
  useSensors,
  type DragEndEvent,
  type DragStartEvent,
} from "@dnd-kit/core";
import { SortableContext, arrayMove, rectSortingStrategy, sortableKeyboardCoordinates, useSortable } from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";

export type SortableItem = {
  id: string;
  /** Nome do item, para o leitor de ecrã ("Mudar a posição de Carla Abreu"). */
  label: string;
  className?: string;
  content: ReactNode;
  /** Botões extra ao lado da pega (ex.: "→ Passados", lápis de editar). */
  extra?: ReactNode;
  /** Lápis de editar (fica a seguir aos botões extra, antes da pega). */
  edit?: ReactNode;
};

type Props = {
  items: SortableItem[];
  /** Server action que grava a nova ordem (lista de ids). */
  onReorder: (ids: string[]) => Promise<{ error?: string } | void>;
  className: string;
};

/**
 * Lista ordenável do backoffice (dnd-kit): arrastar o cartão pela pega ⋮⋮, com
 * rato ou dedo; os outros cartões afastam-se com animação. Teclado: focar a
 * pega, Espaço para pegar, setas para mover, Espaço para largar (Escape cancela).
 * Grava ao largar. Funciona em listas e em grelhas.
 */
export function Sortable({ items, onReorder, className }: Props) {
  const byId = new Map(items.map((i) => [i.id, i]));
  const initial = items.map((i) => i.id);
  const [order, setOrder] = useState(initial);
  const [active, setActive] = useState<string | null>(null);
  const [msg, setMsg] = useState("");
  const [saving, startSaving] = useTransition();
  const dndId = useId();

  // A lista do servidor mudou (item novo, apagado, mudou de grupo): recomeça.
  const key = initial.join(",");
  const [lastKey, setLastKey] = useState(key);
  if (key !== lastKey) {
    setLastKey(key);
    setOrder(initial);
  }

  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 4 } }),
    useSensor(TouchSensor, { activationConstraint: { delay: 120, tolerance: 6 } }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates }),
  );

  const onDragStart = (e: DragStartEvent) => setActive(String(e.active.id));
  const onDragEnd = (e: DragEndEvent) => {
    setActive(null);
    const { active: a, over } = e;
    if (!over || a.id === over.id) return;
    const prev = order;
    const next = arrayMove(order, order.indexOf(String(a.id)), order.indexOf(String(over.id)));
    setOrder(next);
    setMsg("A guardar…");
    startSaving(async () => {
      try {
        const r = await onReorder(next);
        if (r && r.error) throw new Error(r.error);
        setMsg("Ordem guardada.");
      } catch (err) {
        setOrder(prev);
        setMsg(err instanceof Error && err.message ? err.message : "Não foi possível guardar a ordem.");
      }
    });
  };

  const name = (id: string | number) => byId.get(String(id))?.label ?? "";
  const pos = (id: string | number) => order.indexOf(String(id)) + 1;
  const activeItem = active ? byId.get(active) : null;

  return (
    <DndContext
      id={dndId}
      sensors={sensors}
      collisionDetection={closestCenter}
      onDragStart={onDragStart}
      onDragEnd={onDragEnd}
      onDragCancel={() => setActive(null)}
      accessibility={{
        screenReaderInstructions: {
          draggable: "Para mudar a posição: Espaço para pegar, setas para mover, Espaço para largar ou Escape para cancelar.",
        },
        announcements: {
          onDragStart: ({ active: a }) => `${name(a.id)} pegado, na posição ${pos(a.id)} de ${order.length}.`,
          onDragOver: ({ active: a, over }) => (over ? `${name(a.id)} sobre a posição ${pos(over.id)} de ${order.length}.` : `${name(a.id)} fora da lista.`),
          onDragEnd: ({ active: a, over }) => (over ? `${name(a.id)} largado na posição ${pos(over.id)} de ${order.length}.` : `${name(a.id)} largado.`),
          onDragCancel: ({ active: a }) => `Cancelado. ${name(a.id)} voltou à posição ${pos(a.id)}.`,
        },
      }}
    >
      <SortableContext items={order} strategy={rectSortingStrategy}>
        <ul className={`${className} bo-sortable`} aria-busy={saving}>
          {order.map((id) => {
            const it = byId.get(id);
            return it ? <Row key={id} item={it} /> : null;
          })}
        </ul>
      </SortableContext>
      <DragOverlay dropAnimation={{ duration: 180, easing: "cubic-bezier(.2,.7,.1,1)" }}>
        {activeItem ? (
          <ul className={`${className} bo-sortable bo-overlay`}>
            <li className={activeItem.className}>
              {activeItem.content}
              <div className="bo-order">
                {activeItem.extra}
                {activeItem.edit}
                <span className="bo-grip">
                  <Grip />
                </span>
              </div>
            </li>
          </ul>
        ) : null}
      </DragOverlay>
      <p className="bo-sort-msg" role="status">
        {msg}
      </p>
    </DndContext>
  );
}

function Row({ item }: { item: SortableItem }) {
  const { attributes, listeners, setNodeRef, setActivatorNodeRef, transform, transition, isDragging } = useSortable({ id: item.id });
  return (
    <li
      ref={setNodeRef}
      className={[item.className, isDragging ? "dragging" : ""].filter(Boolean).join(" ") || undefined}
      style={{ transform: CSS.Translate.toString(transform), transition }}
    >
      {item.content}
      <div className="bo-order">
        {item.extra}
        {item.edit}
        <button
          ref={setActivatorNodeRef}
          type="button"
          className="bo-grip"
          aria-label={`Mudar a posição de ${item.label}`}
          title="Arrastar para mudar a posição"
          {...attributes}
          {...listeners}
        >
          <Grip />
        </button>
      </div>
    </li>
  );
}

function Grip() {
  return (
    <svg aria-hidden="true" viewBox="0 0 12 20" width="12" height="20">
      {[3, 10, 17].flatMap((y) => [<circle key={`a${y}`} cx="3" cy={y} r="1.7" />, <circle key={`b${y}`} cx="9" cy={y} r="1.7" />])}
    </svg>
  );
}
