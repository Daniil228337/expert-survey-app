import {
  DndContext,
  PointerSensor,
  closestCenter,
  useSensor,
  useSensors,
} from "@dnd-kit/core";
import type { DragEndEvent } from "@dnd-kit/core";
import { SortableContext, arrayMove, useSortable, verticalListSortingStrategy } from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import { ChevronDown, ChevronUp, GripVertical } from "lucide-react";
import { Button } from "@/components/ui/button";
import type { SurveyObject } from "@/types/survey";
import { cn } from "@/lib/utils";

function RankingRow({
  object,
  index,
  total,
  onMove,
}: {
  object: SurveyObject;
  index: number;
  total: number;
  onMove: (from: number, to: number) => void;
}) {
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({
    id: object.id,
  });

  return (
    <div
      ref={setNodeRef}
      style={{ transform: CSS.Transform.toString(transform), transition }}
      className={cn(
        "flex items-center gap-1.5 rounded-lg border border-border bg-card p-3 shadow-sm sm:gap-2",
        isDragging && "z-10 opacity-80 shadow-md",
        index === 0 && "border-primary/40 bg-primary-50"
      )}
    >
      {/* Ручка перетаскивания: увеличенная зона нажатия для пальца.
          touch-none запрещает браузеру перехватывать жест прокруткой,
          select-none — выделением текста, запрет контекстного меню —
          против долгого нажатия на Android. */}
      <button
        type="button"
        className="-ml-1.5 cursor-grab touch-none select-none rounded-md p-2.5 text-muted-foreground active:cursor-grabbing active:bg-secondary [-webkit-touch-callout:none]"
        title="Перетащить"
        onContextMenu={(e) => e.preventDefault()}
        {...attributes}
        {...listeners}
      >
        <GripVertical size={18} />
      </button>

      <span className="w-6 shrink-0 text-center font-mono text-sm font-semibold text-primary">
        {index + 1}
      </span>

      <div className="min-w-0 flex-1">
        <p className="truncate text-sm font-medium">{object.name}</p>
        {object.description && (
          <p className="truncate text-xs text-muted-foreground">{object.description}</p>
        )}
      </div>

      <div className="flex shrink-0 gap-1">
        <Button
          variant="outline"
          size="sm"
          className="h-9 w-9 p-0"
          disabled={index === 0}
          onClick={() => onMove(index, index - 1)}
          title="Выше"
        >
          <ChevronUp size={16} />
        </Button>
        <Button
          variant="outline"
          size="sm"
          className="h-9 w-9 p-0"
          disabled={index === total - 1}
          onClick={() => onMove(index, index + 1)}
          title="Ниже"
        >
          <ChevronDown size={16} />
        </Button>
      </div>
    </div>
  );
}

export function RankingStep({
  objects,
  ranking,
  onChange,
}: {
  objects: SurveyObject[];
  ranking: string[];
  onChange: (next: string[]) => void;
}) {
  // PointerSensor единообразно обрабатывает мышь и палец.
  // На тач-экранах жест не перехватывается прокруткой благодаря
  // touch-action: none на ручке — надёжнее, чем TouchSensor с задержкой
  // (проверено живым тестом на Android, см. Журнал решений).
  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 6 } })
  );

  const ordered = ranking
    .map((id) => objects.find((o) => o.id === id))
    .filter((o): o is SurveyObject => Boolean(o));

  const handleDragEnd = (event: DragEndEvent) => {
    const { active, over } = event;
    if (!over || active.id === over.id) return;
    const from = ranking.indexOf(String(active.id));
    const to = ranking.indexOf(String(over.id));
    if (from !== -1 && to !== -1) onChange(arrayMove(ranking, from, to));
  };

  const handleMove = (from: number, to: number) => {
    if (to < 0 || to >= ranking.length) return;
    onChange(arrayMove(ranking, from, to));
  };

  return (
    <div className="space-y-3">
      <div>
        <h2 className="text-base font-semibold">Ранжирование объектов</h2>
        <p className="text-xs text-muted-foreground">
          Самый важный объект — на первом месте. Перетаскивайте за ручку или используйте кнопки.
        </p>
      </div>

      <DndContext sensors={sensors} collisionDetection={closestCenter} onDragEnd={handleDragEnd}>
        <SortableContext items={ranking} strategy={verticalListSortingStrategy}>
          <div className="space-y-2">
            {ordered.map((object, index) => (
              <RankingRow
                key={object.id}
                object={object}
                index={index}
                total={ordered.length}
                onMove={handleMove}
              />
            ))}
          </div>
        </SortableContext>
      </DndContext>
    </div>
  );
}