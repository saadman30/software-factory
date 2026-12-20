import { useParams } from "react-router";
import { SpecDetail } from "@/components/organisms/spec-detail";
import { PluginScope } from "@/components/molecules/plugin-scope";
import { PageTemplate } from "@/components/templates/page-layout";

export function RequirementDetailPage() {
  const { id } = useParams();
  if (!id) return null;
  return (
    <PluginScope title="Requirement">
      <PageTemplate>
        <SpecDetail id={id} />
      </PageTemplate>
    </PluginScope>
  );
}
