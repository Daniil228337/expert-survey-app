import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import "@/globals.css";

function SurveyApp() {
  return (
    <div className="p-6">
      <h1 className="text-2xl font-bold">Анкета эксперта</h1>
      <p className="text-muted-foreground mt-2">
        Заглушка — будет реализована на Этапе 1.
      </p>
    </div>
  );
}

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <SurveyApp />
  </StrictMode>
);