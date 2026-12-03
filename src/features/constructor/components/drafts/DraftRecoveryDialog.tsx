import { History, Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { formatDateTime } from "@/lib/format";
import type { DraftRecord } from "@/types/survey";

interface DraftRecoveryDialogProps {
  draft: DraftRecord;
  busy: boolean;
  onRestore: () => void;
  onDiscard: () => void;
}

/** Диалог восстановления черновика (Б1 §8.2). Выбор обязателен —
 *  закрытие по клику мимо или Esc заблокировано. */
export function DraftRecoveryDialog({
  draft,
  busy,
  onRestore,
  onDiscard,
}: DraftRecoveryDialogProps) {
  const name = draft.draft.name.trim() === "" ? "Без названия" : draft.draft.name;

  return (
    <Dialog open>
      <DialogContent
        className="sm:max-w-md"
        onInteractOutside={(e) => e.preventDefault()}
        onEscapeKeyDown={(e) => e.preventDefault()}
      >
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <History size={18} className="text-primary" />
            Найден несохранённый черновик
          </DialogTitle>
          <DialogDescription asChild>
            <div className="space-y-1.5 pt-1">
              <p>
                Черновик «<span className="font-medium text-foreground">{name}</span>»
                обновлён {formatDateTime(draft.updatedAt)}.
              </p>
              <p>Восстановить его или удалить и начать заново?</p>
            </div>
          </DialogDescription>
        </DialogHeader>
        <DialogFooter className="sm:justify-end sm:gap-2">
          <Button variant="destructive" onClick={onDiscard} disabled={busy}>
            Удалить черновик
          </Button>
          <Button onClick={onRestore} disabled={busy}>
            {busy && <Loader2 size={16} className="animate-spin" />}
            Восстановить
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}