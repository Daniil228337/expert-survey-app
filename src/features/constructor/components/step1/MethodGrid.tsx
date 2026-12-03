import { useEffect, useState } from "react";
import { toast } from "sonner";
import { Calculator, Check, Grid3x3, ListOrdered, SlidersHorizontal } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { listMethodsCached } from "@/services/surveyService";
import { AppError } from "@/services/tauri";
import { useWizardStore } from "@/stores/wizardStore";
import type { MethodDescriptor } from "@/types/survey";
import { cn } from "@/lib/utils";

const INPUT_TYPE_LABELS: Record<string, string> = {
  ranking: "Ранжирование",
  matrix: "Матрица сравнений",
  ratings: "Прямые оценки",
  "ranking+pairwise": "Ранжирование + пары",
};

const INPUT_TYPE_ICONS: Record<string, typeof ListOrdered> = {
  ranking: ListOrdered,
  matrix: Grid3x3,
  ratings: SlidersHorizontal,
};

const COMPLEXITY_LABELS: Record<string, string> = {
  low: "Низкая сложность",
  medium: "Средняя сложность",
  high: "Высокая сложность",
};

export function MethodGrid() {
  const method = useWizardStore((s) => s.method);
  const methodLocked = useWizardStore((s) => s.methodLocked);
  const setMethod = useWizardStore((s) => s.setMethod);
  const [methods, setMethods] = useState<MethodDescriptor[] | null>(null);

  useEffect(() => {
    listMethodsCached()
      .then(setMethods)
      .catch((e: unknown) => {
        toast.error(e instanceof AppError ? e.message : "Не удалось загрузить методики");
        setMethods([]);
      });
  }, []);

  if (methods === null) {
    return (
      <div className="grid gap-4 md:grid-cols-2">
        <Skeleton className="h-44" />
        <Skeleton className="h-44" />
      </div>
    );
  }

  if (methods.length === 0) {
    return (
      <p className="rounded-lg border border-dashed border-border p-6 text-center text-sm text-muted-foreground">
        Методики не найдены. Проверьте, что приложение собрано корректно.
      </p>
    );
  }

  return (
    <div className="grid gap-4 md:grid-cols-2">
      {methods.map((descriptor) => {
        const Icon = INPUT_TYPE_ICONS[descriptor.inputType] ?? Calculator;
        const selected = method === descriptor.id;
        const disabled = methodLocked && !selected;
        return (
          <button
            key={descriptor.id}
            type="button"
            disabled={disabled}
            onClick={() => setMethod(descriptor.id)}
            className={cn(
              "relative rounded-xl border bg-card p-5 text-left shadow-sm transition-all",
              selected
                ? "border-primary ring-2 ring-ring/30"
                : "border-border hover:border-primary/40 hover:shadow-md",
              disabled && "cursor-not-allowed opacity-50"
            )}
          >
            {selected && (
              <span className="absolute right-3 top-3 flex h-6 w-6 items-center justify-center rounded-full bg-primary text-primary-foreground">
                <Check size={14} />
              </span>
            )}
            <span className="flex items-center gap-2">
              <Icon size={20} className="text-primary" />
              <span className="font-semibold">{descriptor.displayName}</span>
            </span>
            <span className="mt-2 block text-sm text-muted-foreground">
              {descriptor.description}
            </span>
            <span className="mt-3 flex flex-wrap gap-2">
              <Badge variant="secondary">
                {INPUT_TYPE_LABELS[descriptor.inputType] ?? descriptor.inputType}
              </Badge>
              <Badge variant="outline">
                {COMPLEXITY_LABELS[descriptor.complexity] ?? descriptor.complexity}
              </Badge>
              <Badge variant="outline" className="font-mono">
                Сравнений: {descriptor.comparisonsFormula}
              </Badge>
            </span>
          </button>
        );
      })}
    </div>
  );
}