import { Navigate, useParams } from "react-router";
import { useRuns } from "@/providers/runs-provider";

export function SpecsRedirect() {
  return <Navigate to="/requests" replace />;
}

export function SpecNewRedirect() {
  return <Navigate to="/new/requirements" replace />;
}

export function SpecDetailRedirect() {
  const { id } = useParams();
  const { getRunForSpec } = useRuns();
  const run = id ? getRunForSpec(id) : undefined;
  if (!run) return <Navigate to="/requests" replace />;
  return <Navigate to={`/requests/${run.id}?tab=requirements`} replace />;
}
