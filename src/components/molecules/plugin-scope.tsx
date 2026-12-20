import { Link } from "@/components/atoms/link";
import { Button } from "@/components/atoms/ui/button";
import { EmptyState } from "@/components/molecules/empty-state";
import { PageHeader, PageTemplate } from "@/components/templates/page-layout";
import { useFactory } from "@/providers/factory-provider";
import { paths } from "@/lib/paths";
import type { ReactNode } from "react";

export function PluginScope({
  title,
  children,
}: {
  title: string;
  children: ReactNode;
}) {
  const { plugins, selectedPluginId, setSelectedPluginId } = useFactory();
  const plugin = plugins.find((item) => item.id === selectedPluginId) ?? plugins[0];
  if (!plugin || plugin.id === "formflow") return children;

  return (
    <PageTemplate
      header={
        <PageHeader
          eyebrow={plugin.name}
          title={title}
          description={plugin.summary}
        />
      }
    >
      <EmptyState
        title={`${plugin.name} is not on the live line yet`}
        description="Switch back to FormFlow to operate requests, knowledge, rules, and releases. Other plugins stay in the catalog until their specs are ready."
        action={
          <div className="flex flex-wrap gap-2">
            <Button onClick={() => setSelectedPluginId("formflow")}>Switch to FormFlow</Button>
            <Button variant="outline" nativeButton={false} render={<Link href={paths.governance} />}>
              Open catalog
            </Button>
          </div>
        }
      />
    </PageTemplate>
  );
}
