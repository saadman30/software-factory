import { Suspense } from "react";
import { Link } from "@/components/link";
import { Plus, ScrollText } from "lucide-react";
import { PageBody, PageHeader } from "@/components/page-header";
import { RunsTable } from "@/components/runs/runs-table";
import { Button } from "@/components/ui/button";

export function RunsPage() {
  return (
    <>
      <PageHeader
        eyebrow="Work"
        title="Requests"
        description="Open a request to see the next step."
        icon={<ScrollText className="size-5" aria-hidden="true" />}
        actions={
          <Button size="lg" className="hidden h-10 lg:inline-flex" nativeButton={false} render={<Link href="/new" />}>
            <Plus className="size-4" aria-hidden="true" />
            New request
          </Button>
        }
      />
      <PageBody>
        <Suspense fallback={<p className="text-sm text-muted-foreground">Loading requests…</p>}>
          <RunsTable />
        </Suspense>
      </PageBody>
    </>
  );
}
