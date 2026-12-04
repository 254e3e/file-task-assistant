import type { ReactNode } from 'react';
import { DndContext, KeyboardSensor, PointerSensor, TouchSensor, closestCenter, useSensor, useSensors, type DragEndEvent } from '@dnd-kit/core';
import { SortableContext, arrayMove, sortableKeyboardCoordinates, useSortable, verticalListSortingStrategy } from '@dnd-kit/sortable';
import { GripVertical } from 'lucide-react';

/** Drag-and-drop list (mouse, touch and keyboard) used by specifications and attribute values. */
export function SortableList<T>({ items, idOf, onReorder, children }: { items: T[]; idOf: (item: T) => string; onReorder: (items: T[]) => void; children: (item: T, index: number, handle: ReactNode) => ReactNode }) {
  const sensors = useSensors(useSensor(PointerSensor, { activationConstraint: { distance: 5 } }), useSensor(TouchSensor, { activationConstraint: { delay: 150, tolerance: 6 } }), useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates }));
  const ids = items.map(idOf);
  const end = (e: DragEndEvent) => { if (!e.over || e.active.id === e.over.id) return; const from = ids.indexOf(String(e.active.id)), to = ids.indexOf(String(e.over.id)); if (from >= 0 && to >= 0) onReorder(arrayMove(items, from, to)); };
  return (
    <DndContext sensors={sensors} collisionDetection={closestCenter} onDragEnd={end}>
      <SortableContext items={ids} strategy={verticalListSortingStrategy}>
        {items.map((item, index) => <Row key={idOf(item)} id={idOf(item)} label={`Drag to reorder item ${index + 1}`}>{handle => children(item, index, handle)}</Row>)}
      </SortableContext>
    </DndContext>
  );
}

function Row({ id, label, children }: { id: string; label: string; children: (handle: ReactNode) => ReactNode }) {
  const { attributes, listeners, setNodeRef, setActivatorNodeRef, transform, transition, isDragging } = useSortable({ id });
  const handle = <button type="button" ref={setActivatorNodeRef} {...attributes} {...listeners} aria-label={label} title="Drag to reorder" className="flex h-9 w-8 shrink-0 cursor-grab touch-none items-center justify-center rounded-md text-muted-foreground hover:bg-secondary active:cursor-grabbing"><GripVertical className="h-4 w-4" /></button>;
  return <div ref={setNodeRef} style={{ transform: transform ? `translate3d(${transform.x}px, ${transform.y}px, 0)` : undefined, transition, position: 'relative', zIndex: isDragging ? 10 : undefined, opacity: isDragging ? 0.85 : undefined }}>{children(handle)}</div>;
}
