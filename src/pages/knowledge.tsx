import { Suspense } from "react";
import { KnowledgePage as KnowledgePageClient } from "@/components/knowledge/knowledge-page";

export function KnowledgePage() {
  return (
    <Suspense fallback={<p className="p-6 text-sm text-muted-foreground">Loading knowledge…</p>}>
      <KnowledgePageClient />
    </Suspense>
  );
}
