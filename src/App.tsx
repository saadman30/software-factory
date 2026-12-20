import { Suspense } from "react";
import { BrowserRouter, Navigate, Outlet, Route, Routes, useLocation, useParams } from "react-router";
import { ThemeProvider } from "@/providers/theme-provider";
import { AppShell } from "@/components/templates/app-shell";
import { HomePage } from "@/pages/home";
import { MetricsPage } from "@/pages/metrics";
import { PromptsPage } from "@/pages/prompts";
import { RulesPage } from "@/pages/rules";
import { SpecNewPage } from "@/pages/spec-new";
import { KnowledgeDetailPage } from "@/pages/knowledge-detail";
import { KnowledgePage } from "@/pages/knowledge";
import { NotFoundPage } from "@/pages/not-found";
import { RunDetailPage } from "@/pages/run-detail";
import { TraceDetailPage } from "@/pages/trace-detail";
import { TracesPage } from "@/pages/traces";
import { QueuePage } from "@/pages/queue";
import { ReleasesPage } from "@/pages/releases";
import { EvalsPage } from "@/pages/evals";
import { GovernancePage } from "@/pages/governance";
import { IncomingPage } from "@/pages/incoming";
import { RequirementsPage } from "@/pages/requirements";
import { RequirementDetailPage } from "@/pages/requirement-detail";
import {
  ChangeSpecRedirect,
  ChangeSpecsRedirect,
  LegacyRequestRedirect,
  SpecDetailRedirect,
  SpecNewRedirect,
} from "@/pages/spec-redirects";

function AppLayout() {
  return (
    <ThemeProvider>
      <Suspense fallback={<div className="min-h-screen bg-background" />}>
        <AppShell>
          <Outlet />
        </AppShell>
      </Suspense>
    </ThemeProvider>
  );
}

export default function App() {
  return (
    <BrowserRouter>
      <Routes>
        <Route element={<AppLayout />}>
          <Route index element={<HomePage />} />
          <Route path="requirements" element={<RequirementsPage />} />
          <Route path="requirements/new" element={<SpecNewPage />} />
          <Route path="requirements/:id" element={<RequirementDetailPage />} />
          <Route path="change-specs" element={<ChangeSpecsRedirect />} />
          <Route path="change-specs/:id" element={<ChangeSpecRedirect />} />
          <Route path="queue" element={<QueuePage />} />
          <Route path="queue/:id" element={<RunDetailPage />} />
          <Route path="requests" element={<Navigate to="/requirements" replace />} />
          <Route path="requests/:id" element={<LegacyRequestRedirect />} />
          <Route path="runs" element={<Navigate to="/queue" replace />} />
          <Route path="runs/:id" element={<RunAlias />} />
          <Route path="incoming" element={<IncomingPage />} />
          <Route path="releases" element={<ReleasesPage />} />
          <Route path="specs" element={<KnowledgePage />} />
          <Route path="specs/:id" element={<KnowledgeDetailPage />} />
          <Route path="knowledge" element={<Navigate to="/specs" replace />} />
          <Route path="knowledge/:id" element={<KnowledgeAlias />} />
          <Route path="new" element={<Navigate to="/requirements/new" replace />} />
          <Route path="new/requirements" element={<Navigate to="/requirements/new" replace />} />
          <Route path="specs/new" element={<SpecNewRedirect />} />
          <Route path="rules" element={<RulesPage />} />
          <Route path="prompts" element={<PromptsPage />} />
          <Route path="performance" element={<MetricsPage />} />
          <Route path="metrics" element={<Navigate to="/performance" replace />} />
          <Route path="evals" element={<EvalsPage />} />
          <Route path="governance" element={<GovernancePage />} />
          <Route path="traces" element={<TracesPage />} />
          <Route path="traces/:id" element={<TraceDetailPage />} />
          <Route path="*" element={<NotFoundPage />} />
        </Route>
      </Routes>
    </BrowserRouter>
  );
}

function RunAlias() {
  const { id } = useParams();
  const location = useLocation();
  return <Navigate to={`/queue/${id}${location.search}`} replace />;
}

function KnowledgeAlias() {
  const { id } = useParams();
  const location = useLocation();
  return <Navigate to={`/specs/${id}${location.search}`} replace />;
}
