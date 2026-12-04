import { FileText } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import type { Paragraph } from "@/types/analysis";
import { cn } from "@/lib/utils";

export function ConclusionBlock({ paragraphs }: { paragraphs: Paragraph[] }) {
  return (
    <Card className="shadow-sm">
      <CardHeader>
        <CardTitle className="flex items-center gap-2 text-base">
          <FileText size={17} className="text-primary" /> Автоматическое заключение
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-3">
        {paragraphs.map((paragraph, index) => (
          <p
            key={`${paragraph.kind}-${index}`}
            className={cn(
              "text-sm leading-relaxed",
              paragraph.level === "warning" &&
                "rounded-md border-l-2 border-warning bg-warning-bg p-3",
              paragraph.level === "critical" &&
                "rounded-md border-l-2 border-danger bg-danger-bg p-3"
            )}
          >
            {paragraph.text}
          </p>
        ))}
      </CardContent>
    </Card>
  );
}