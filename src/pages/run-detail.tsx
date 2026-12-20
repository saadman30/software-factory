import { useParams } from "react-router";
import { RunDetail } from "@/components/runs/run-detail";

export function RunDetailPage() {
  const { id } = useParams();
  if (!id) return null;
  return <RunDetail key={id} id={id} />;
}
