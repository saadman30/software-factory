import { useParams } from "react-router";
import { SpecDetail } from "@/components/organisms/spec-detail";
import { PageTemplate } from "@/components/templates/page-layout";

export function SpecDetailPage() {
  const { id } = useParams();
  if (!id) return null;
  return (
    <PageTemplate>
      <SpecDetail id={id} />
    </PageTemplate>
  );
}
