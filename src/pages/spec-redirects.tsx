import { Navigate, useParams } from "react-router";
import { useRuns } from "@/providers/runs-provider";
import { isFactoryRun } from "@/lib/workflow";
import { paths } from "@/lib/paths";

export function SpecNewRedirect() {
  return <Navigate to="/requirements/new" replace />;
}

export function SpecDetailRedirect() {
  const { id } = useParams();
  const { getSpecById } = useRuns();
  const spec = id ? getSpecById(id) : undefined;
  if (!spec) return <Navigate to="/requirements" replace />;
  return <Navigate to={paths.requirement(spec.id)} replace />;
}

export function ChangeSpecsRedirect() {
  return <Navigate to={paths.requirements} replace />;
}

export function ChangeSpecRedirect() {
  const { id } = useParams();
  if (!id) return <Navigate to={paths.requirements} replace />;
  return <Navigate to={paths.requirement(id)} replace />;
}

export function LegacyRequestRedirect() {
  const { id } = useParams();
  const { getRunById, getSpecById, getSpecForRun } = useRuns();
  if (!id) return <Navigate to="/requirements" replace />;
  const run = getRunById(id);
  if (run && isFactoryRun(run)) return <Navigate to="/queue" replace />;
  const spec = getSpecById(id) ?? (run ? getSpecForRun(run.id) : undefined);
  if (spec) {
    return <Navigate to={paths.requirement(spec.id)} replace />;
  }
  return <Navigate to="/queue" replace />;
}
