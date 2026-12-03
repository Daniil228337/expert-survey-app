import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { useWizardStore } from "@/stores/wizardStore";
import type { WizardValidationError } from "@/features/constructor/validation";

export function GeneralSection({ errors }: { errors: WizardValidationError[] }) {
  const name = useWizardStore((s) => s.name);
  const description = useWizardStore((s) => s.description);
  const instructionText = useWizardStore((s) => s.instructionText);
  const setName = useWizardStore((s) => s.setName);
  const setDescription = useWizardStore((s) => s.setDescription);
  const setInstructionText = useWizardStore((s) => s.setInstructionText);

  const nameError = errors.find((e) => e.field === "name");
  const instructionError = errors.find((e) => e.field === "instructionText");

  return (
    <section className="space-y-4">
      <div>
        <h3 className="text-base font-semibold">Общие сведения</h3>
        <p className="text-xs text-muted-foreground">Название увидят эксперты в анкете.</p>
      </div>

      <div className="space-y-1.5">
        <Label htmlFor="survey-name">
          Название опроса <span className="text-danger">*</span>
        </Label>
        <Input
          id="survey-name"
          value={name}
          placeholder="Например: Оценка критериев надёжности датчиков"
          onChange={(e) => setName(e.target.value)}
          className={nameError ? "border-danger" : undefined}
        />
        {nameError ? (
          <p className="text-xs text-danger">{nameError.message}</p>
        ) : (
          <p className="text-xs text-muted-foreground">{name.length}/200</p>
        )}
      </div>

      <div className="space-y-1.5">
        <Label htmlFor="survey-description">Описание (необязательно)</Label>
        <Textarea
          id="survey-description"
          value={description}
          rows={2}
          placeholder="Что оцениваем и зачем"
          onChange={(e) => setDescription(e.target.value)}
        />
      </div>

      <div className="space-y-1.5">
        <Label htmlFor="survey-instruction">Инструкция для эксперта</Label>
        <Textarea
          id="survey-instruction"
          value={instructionText}
          rows={3}
          onChange={(e) => setInstructionText(e.target.value)}
          className={instructionError ? "border-danger" : undefined}
        />
        {instructionError ? (
          <p className="text-xs text-danger">{instructionError.message}</p>
        ) : (
          <p className="text-xs text-muted-foreground">{instructionText.length}/2000</p>
        )}
      </div>
    </section>
  );
}