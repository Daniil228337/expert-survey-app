export function ProgressBar({
  current,
  total,
  title,
}: {
  current: number;
  total: number;
  title: string;
}) {
  const percent = Math.round((current / total) * 100);
  return (
    <div className="space-y-1.5">
      <div className="flex items-center justify-between text-xs text-muted-foreground">
        <span>{title}</span>
        <span className="font-mono">
          {current}/{total} · {percent}%
        </span>
      </div>
      <div className="h-2 overflow-hidden rounded-full bg-secondary">
        <div
          className="h-full rounded-full bg-primary transition-all duration-300"
          style={{ width: `${percent}%` }}
        />
      </div>
    </div>
  );
}