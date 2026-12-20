import { useParams } from "react-router";
import { KnowledgeDetail } from "@/components/knowledge/knowledge-detail";

export function KnowledgeDetailPage() {
  const { id } = useParams();
  if (!id) return null;
  return <KnowledgeDetail key={id} id={id} />;
}
