import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import "@/globals.css";

function ReportTemplate() {
  return (
    <div className="p-6">
      <h1 className="text-2xl font-bold">Отчёт</h1>
      <p className="text-muted-foreground mt-2">
        Заглушка — будет реализована на Этапе 6.
      </p>
    </div>
  );
}

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <ReportTemplate />
  </StrictMode>
);