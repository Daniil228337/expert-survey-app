import { HashRouter, NavLink, Navigate, Outlet, Route, Routes } from "react-router-dom";
import { Sigma } from "lucide-react";
import { Toaster } from "@/components/ui/toaster";
import { SurveyListPage } from "@/features/constructor/pages/SurveyListPage";
import { WizardPage } from "@/features/constructor/pages/WizardPage";
import { TestPage } from "@/pages/TestPage";
import { cn } from "@/lib/utils";
import { PublishPage } from "@/features/collection/pages/PublishPage";
import { IndividualAnalysisPage } from "@/features/analysis/pages/IndividualAnalysisPage";

const navLink = ({ isActive }: { isActive: boolean }) =>
  cn(
    "rounded-md px-3 py-1.5 text-sm font-medium transition-colors",
    isActive
      ? "bg-primary-50 text-primary-700"
      : "text-muted-foreground hover:bg-secondary hover:text-foreground"
  );

function RootLayout() {
  return (
    <div className="app-shell min-h-screen">
      <header className="sticky top-0 z-40 border-b border-border bg-background/85 backdrop-blur">
        <div className="mx-auto flex max-w-6xl items-center gap-4 px-6 py-3">
          <div className="flex items-center gap-2.5">
            <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-gradient-to-br from-primary to-primary-700 shadow-sm">
              <Sigma size={17} className="text-primary-foreground" />
            </span>
            <span className="text-sm font-semibold tracking-tight">
              Экспертные системы оценивания
            </span>
          </div>
          <nav className="ml-auto flex items-center gap-1">
            <NavLink to="/surveys" className={navLink}>Опросы</NavLink>
            <NavLink to="/test" className={navLink}>Панель фундамента</NavLink>
          </nav>
        </div>
      </header>
      <Outlet />
    </div>
  );
}

function Placeholder({ title }: { title: string }) {
  return (
    <div className="mx-auto max-w-3xl animate-fade-up p-6">
      <h1 className="text-2xl font-bold">{title}</h1>
      <p className="mt-2 text-muted-foreground">
        Раздел будет реализован на следующих этапах. Это тестовый маршрут для проверки HashRouter.
      </p>
    </div>
  );
}

export default function App() {
  return (
    <>
      <HashRouter>
        <Routes>
          <Route element={<RootLayout />}>
            <Route path="/" element={<Navigate to="/surveys" replace />} />
            <Route path="/surveys" element={<SurveyListPage />} />
            <Route path="/surveys/new" element={<WizardPage />} />
            <Route path="/surveys/:id/edit" element={<WizardPage />} />
            <Route path="/test" element={<TestPage />} />
            <Route path="/workspace/:surveyId" element={<Placeholder title="Рабочая область" />} />
            <Route path="*" element={<Navigate to="/surveys" replace />} />
            <Route path="/surveys/:id/publish" element={<PublishPage />} />
            <Route path="/analysis/:responseId" element={<IndividualAnalysisPage />} />
          </Route>
        </Routes>
      </HashRouter>
      <Toaster />
    </>
  );
}