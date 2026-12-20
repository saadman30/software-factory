import { Navigate, useParams } from "react-router";
import { useRuns } from "@/components/runs/runs-provider";

export function SpecsRedirect() {
  return <Navigate to="/runs" replace />;
}

export function SpecNewRedirect() {
  return <Navigate to="/new/requirements" replace />;
}

export function SpecDetailRedirect() {
  const { id } = useParams();
  const { getRunForSpec } = useRuns();
  const run = id ? getRunForSpec(id) : undefined;
  if (!run) return <Navigate to="/runs" replace />;
  return <Navigate to={`/runs/${run.id}?tab=requirements`} replace />;
}
