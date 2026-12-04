import { useState } from "react";
import { ArrowRight, ListOrdered } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import type { SurveyConfig } from "@/types/survey";

export function WelcomeStep({
  config,
  initialName,
  onStart,
}: {
  config: SurveyConfig;
  initialName: string;
  onStart: (name: string) => void;
}) {
  const [name, setName] = useState(initialName);
  const [touched, setTouched] = useState(false);
  const valid = name.trim().length >= 2;

  return (
    <div className="space-y-5">
      <div className="space-y-2">
        <h1 className="text-xl font-bold sm:text-2xl">{config.name}</h1>
        {config.description && (
          <p className="text-sm text-muted-foreground">{config.description}</p>
        )}
      </div>

      <div className="rounded-lg border border-border bg-muted p-4 text-sm">
        <p className="flex items-center gap-2 font-medium">
          <ListOrdered size={16} className="text-primary" />
          Что нужно сделать
        </p>
        <p className="mt-2 leading-relaxed text-muted-foreground">
          {config.instructionText ||
            "Расположите объекты в порядке убывания важности: самый важный — сверху."}
        </p>
        <p className="mt-2 text-xs text-muted-foreground">
          Объектов: <span className="font-mono">{config.objects.length}</span> · примерно 1–2 минуты
        </p>
      </div>

      <div className="space-y-1.5">
        <Label htmlFor="expert-name">
          Ваше ФИО <span className="text-danger">*</span>
        </Label>
        <Input
          id="expert-name"
          value={name}
          placeholder="Иванов Иван Иванович"
          className="text-base"
          onChange={(e) => setName(e.target.value)}
          onBlur={() => setTouched(true)}
        />
        {touched && !valid && (
          <p className="text-xs text-danger">Введите фамилию и имя (минимум 2 символа)</p>
        )}
      </div>

      <Button
        className="w-full sm:w-auto"
        size="lg"
        onClick={() => {
          setTouched(true);
          if (valid) onStart(name.trim());
        }}
      >
        Начать <ArrowRight size={16} />
      </Button>
    </div>
  );
}