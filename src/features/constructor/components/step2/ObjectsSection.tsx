import { useState } from "react";
import { DndContext, PointerSensor, closestCenter, useSensor, useSensors } from "@dnd-kit/core";
import type { DragEndEvent } from "@dnd-kit/core";
import { SortableContext, useSortable, verticalListSortingStrategy } from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import { ChevronDown, ChevronUp, GripVertical, Plus, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { useWizardStore } from "@/stores/wizardStore";
import type { SurveyObject } from "@/types/survey";
import type { WizardValidationError } from "@/features/constructor/validation";
import { cn } from "@/lib/utils";

function ObjectRow({
  object,
  index,
  errors,
}: {
  object: SurveyObject;
  index: number;
  errors: WizardValidationError[];
}) {
  const count = useWizardStore((s) => s.objects.length);
  const removeObject = useWizardStore((s) => s.removeObject);
  const updateObject = useWizardStore((s) => s.updateObject);
  const moveObject = useWizardStore((s) => s.moveObject);

  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({
    id: object.id,
  });

  const nameError = errors.find((e) => e.field === `objects[${index}].name`);
  const descriptionError = errors.find((e) => e.field === `objects[${index}].description`);

  return (
    <div
      ref={setNodeRef}
      style={{ transform: CSS.Transform.toString(transform), transition }}
      className={cn(
        "rounded-lg border border-border bg-card p-3 shadow-sm",
        isDragging && "z-10 opacity-80 shadow-md"
      )}
    >
      <div className="flex items-start gap-2">
        <button
          type="button"
          className="mt-1.5 cursor-grab touch-none select-none rounded-md p-1 text-muted-foreground hover:text-foreground"
          title="Перетащить"
          {...attributes}
          {...listeners}
        >
          <GripVertical size={16} />
        </button>
        <span className="mt-2.5 w-6 text-center font-mono text-sm text-muted-foreground">
          {index + 1}
        </span>

        <div className="flex-1 space-y-2">
          <Input
            value={object.name}
            placeholder={`Объект ${index + 1}`}
            onChange={(e) => updateObject(object.id, { name: e.target.value })}
            className={nameError ? "border-danger" : undefined}
          />
          {nameError && <p className="text-xs text-danger">{nameError.message}</p>}
          <Textarea
            value={object.description}
            rows={1}
            placeholder="Описание для эксперта (необязательно)"
            onChange={(e) => updateObject(object.id, { description: e.target.value })}
            className={cn("min-h-8", descriptionError && "border-danger")}
          />
          {descriptionError && <p className="text-xs text-danger">{descriptionError.message}</p>}
        </div>

        <div className="flex flex-col gap-1">
          <Button
            variant="ghost"
            size="sm"
            className="h-7 w-7 p-0"
            disabled={index === 0}
            onClick={() => moveObject(index, index - 1)}
            title="Вверх"
          >
            <ChevronUp size={16} />
          </Button>
          <Button
            variant="ghost"
            size="sm"
            className="h-7 w-7 p-0"
            disabled={index === count - 1}
            onClick={() => moveObject(index, index + 1)}
            title="Вниз"
          >
            <ChevronDown size={16} />
          </Button>
        </div>

        <Button
          variant="ghost"
          size="sm"
          className="mt-1 h-7 w-7 p-0 text-danger hover:bg-danger-bg hover:text-danger"
          disabled={count <= 2}
          onClick={() => removeObject(object.id)}
          title={count <= 2 ? "Минимум 2 объекта" : "Удалить объект"}
        >
          <Trash2 size={16} />
        </Button>
      </div>
    </div>
  );
}

export function ObjectsSection({ errors }: { errors: WizardValidationError[] }) {
  const objects = useWizardStore((s) => s.objects);
  const addObject = useWizardStore((s) => s.addObject);
  const addObjectsBulk = useWizardStore((s) => s.addObjectsBulk);
  const moveObject = useWizardStore((s) => s.moveObject);

  const [bulkOpen, setBulkOpen] = useState(false);
  const [bulkText, setBulkText] = useState("");

  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 5 } })
  );

  const objectsError = errors.find((e) => e.field === "objects");

  const handleDragEnd = (event: DragEndEvent) => {
    const { active, over } = event;
    if (!over || active.id === over.id) return;
    const from = objects.findIndex((o) => o.id === active.id);
    const to = objects.findIndex((o) => o.id === over.id);
    if (from !== -1 && to !== -1) moveObject(from, to);
  };

  const applyBulk = () => {
    const names = bulkText
      .split("\n")
      .map((line) => line.trim())
      .filter((line) => line.length > 0);
    if (names.length === 0) return;
    addObjectsBulk(names);
    setBulkText("");
    setBulkOpen(false);
    toastNamesAdded(names.length);
  };

  return (
    <section className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h3 className="text-base font-semibold">Объекты сравнения</h3>
          <p className="text-xs text-muted-foreground">
            Минимум 2 объекта. Порядок можно менять перетаскиванием или кнопками.
          </p>
        </div>
        <div className="flex gap-2">
          <Button variant="outline" size="sm" onClick={() => setBulkOpen((v) => !v)}>
            Массовое добавление
          </Button>
          <Button size="sm" onClick={addObject}>
            <Plus size={16} /> Добавить объект
          </Button>
        </div>
      </div>

      {objectsError && <p className="text-xs text-danger">{objectsError.message}</p>}

      {bulkOpen && (
        <div className="space-y-2 rounded-lg border border-dashed border-border p-3">
          <Textarea
            value={bulkText}
            rows={4}
            placeholder={"Каждая строка — отдельный объект:\nТочность\nНадёжность\nСтоимость"}
            onChange={(e) => setBulkText(e.target.value)}
          />
          <Button size="sm" variant="secondary" onClick={applyBulk}>
            Добавить из списка
          </Button>
        </div>
      )}

      {objects.length === 0 ? (
        <p className="rounded-lg border border-dashed border-border p-8 text-center text-sm text-muted-foreground">
          Объектов пока нет — нажмите «Добавить объект» или воспользуйтесь массовым добавлением.
        </p>
      ) : (
        <DndContext sensors={sensors} collisionDetection={closestCenter} onDragEnd={handleDragEnd}>
          <SortableContext items={objects.map((o) => o.id)} strategy={verticalListSortingStrategy}>
            <div className="space-y-2">
              {objects.map((object, index) => (
                <ObjectRow key={object.id} object={object} index={index} errors={errors} />
              ))}
            </div>
          </SortableContext>
        </DndContext>
      )}
    </section>
  );
}

function toastNamesAdded(count: number) {
  // Динамический импорт не нужен: соннер уже в бандле.
  // Вынесено, чтобы не раздувать компонент.
  import("sonner").then(({ toast }) => toast.success(`Добавлено объектов: ${count}`));
}