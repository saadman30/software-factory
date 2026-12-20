import { Suspense } from "react";
import { BrowserRouter, Outlet, Route, Routes } from "react-router";
import { ThemeProvider } from "@/components/theme-provider";
import { AppShell } from "@/components/layout/app-shell";
import { HomePage } from "@/components/home/home-page";
import { MetricsPageClient } from "@/components/metrics/metrics-page";
import { PromptsPageClient } from "@/components/prompts/prompts-page";
import { RulesPageClient } from "@/components/rules/rules-page";
import { SpecNewPage } from "@/components/specs/spec-new";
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
          <Route path="runs" element={<RunsPage />} />
          <Route path="runs/:id" element={<RunDetailPage />} />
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
          <Route path="rules" element={<RulesPageClient />} />
          <Route path="prompts" element={<PromptsPageClient />} />
          <Route path="metrics" element={<MetricsPageClient />} />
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
