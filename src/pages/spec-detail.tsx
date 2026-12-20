import { useParams } from "react-router";
import { SpecDetail } from "@/components/specs/spec-detail";

export function SpecDetailPage() {
  const { id } = useParams();
  if (!id) return null;
  return <SpecDetail id={id} />;
}
