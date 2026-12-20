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
import { NewRunPage } from "@/pages/new-run";
import { NotFoundPage } from "@/pages/not-found";
import { RunDetailPage } from "@/pages/run-detail";
import { RunsPage } from "@/pages/runs";
import { TraceDetailPage } from "@/pages/trace-detail";
import { TracesPage } from "@/pages/traces";
import { QueuePage } from "@/pages/queue";
import { ReleasesPage } from "@/pages/releases";
import { EvalsPage } from "@/pages/evals";
import { GovernancePage } from "@/pages/governance";
import { IncomingPage } from "@/pages/incoming";
import {
  SpecDetailRedirect,
  SpecNewRedirect,
  SpecsRedirect,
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
          <Route path="requests" element={<RunsPage />} />
          <Route path="requests/:id" element={<RunDetailPage />} />
          <Route path="runs" element={<Navigate to="/requests" replace />} />
          <Route path="runs/:id" element={<RunAlias />} />
          <Route path="queue" element={<QueuePage />} />
          <Route path="incoming" element={<IncomingPage />} />
          <Route path="releases" element={<ReleasesPage />} />
          <Route path="knowledge" element={<KnowledgePage />} />
          <Route path="knowledge/:id" element={<KnowledgeDetailPage />} />
          <Route path="new" element={<NewRunPage />} />
          <Route path="new/requirements" element={<SpecNewPage />} />
          <Route path="specs" element={<SpecsRedirect />} />
          <Route path="specs/new" element={<SpecNewRedirect />} />
          <Route path="specs/:id" element={<SpecDetailRedirect />} />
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
  return <Navigate to={`/requests/${id}${location.search}`} replace />;
}
