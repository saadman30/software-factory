import { Suspense } from "react";
import { TracesPage as TracesPageClient } from "@/components/traces/traces-page";

export function TracesPage() {
  return (
    <Suspense fallback={<p className="p-6 text-sm text-muted-foreground">Loading traces…</p>}>
      <TracesPageClient />
    </Suspense>
  );
}
