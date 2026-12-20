import { Suspense } from "react";
import { Link } from "@/components/atoms/link";
import { Plus, ScrollText } from "lucide-react";
import { PageHeader, PageTemplate } from "@/components/templates/page-layout";
import { RunsTable } from "@/components/organisms/runs-table";
import { Button } from "@/components/atoms/ui/button";
import { PluginScope } from "@/components/molecules/plugin-scope";

export function RunsPage() {
  return (
    <PluginScope title="Requests">
    <PageTemplate
      header={
        <PageHeader
          eyebrow="Work"
          title="Requests"
          description="Each request proposes a change to a current spec. Open one to see the next step."
          icon={<ScrollText className="size-5" aria-hidden="true" />}
          actions={
            <Button size="lg" className="hidden h-10 lg:inline-flex" nativeButton={false} render={<Link href="/new" />}>
              <Plus className="size-4" aria-hidden="true" />
              New request
            </Button>
          }
        />
      }
    >
        <Suspense fallback={<p className="text-sm text-muted-foreground">Loading requests…</p>}>
          <RunsTable />
        </Suspense>
    </PageTemplate>
    </PluginScope>
  );
}
