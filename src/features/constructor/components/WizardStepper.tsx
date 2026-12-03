import { Check } from "lucide-react";
import { cn } from "@/lib/utils";

const STEPS = [
  { step: 1, title: "Методика" },
  { step: 2, title: "Настройка" },
  { step: 3, title: "Сохранение" },
] as const;

export function WizardStepper({ current }: { current: 1 | 2 | 3 }) {
  return (
    <ol className="flex flex-wrap items-center gap-y-2">
      {STEPS.map(({ step, title }, index) => {
        const done = step < current;
        const active = step === current;
        return (
          <li key={step} className="flex items-center">
            {index > 0 && <span className="mx-3 h-px w-10 bg-border" aria-hidden />}
            <span className="flex items-center gap-2">
              <span
                className={cn(
                  "flex h-8 w-8 items-center justify-center rounded-full border text-sm font-semibold transition-colors",
                  active && "border-primary bg-primary text-primary-foreground",
                  done && "border-success bg-success-bg text-success",
                  !active && !done && "border-border bg-background text-muted-foreground"
                )}
              >
                {done ? <Check size={16} /> : step}
              </span>
              <span
                className={cn(
                  "text-sm",
                  active ? "font-semibold text-foreground" : "text-muted-foreground"
                )}
              >
                {title}
              </span>
            </span>
          </li>
        );
      })}
    </ol>
  );
}