import { useState } from "react";
import { useNavigate } from "react-router";
import { toast } from "sonner";
import { Button } from "@/components/atoms/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/atoms/ui/dialog";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/atoms/ui/select";
import type { StageKey } from "@/lib/types";
import { useRuns } from "@/providers/runs-provider";

export function RerunStageDialog({
  runId,
  stageKey,
  nextRunNumber,
}: {
  runId: string;
  stageKey: StageKey;
  nextRunNumber: number;
}) {
  const { rerunRequest } = useRuns();
  const navigate = useNavigate();
  const [open, setOpen] = useState(false);
  const [promptVersion, setPromptVersion] = useState("1.3");
  const [rulesVersion, setRulesVersion] = useState("0.4");

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger render={<Button variant="outline" size="sm" />}>
        Re-run this step
      </DialogTrigger>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Re-run this step</DialogTitle>
          <DialogDescription>
            This starts another factory run of the same request. Earlier runs stay
            on the request so you can compare them.
          </DialogDescription>
        </DialogHeader>
        <div className="grid gap-3 py-2">
          <label className="space-y-1.5 text-sm">
            <span className="font-medium">Instruction version</span>
            <Select
              value={promptVersion}
              onValueChange={(v) => v && setPromptVersion(v)}
            >
              <SelectTrigger className="w-full">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="1.3">v1.3 (current)</SelectItem>
                <SelectItem value="1.2">v1.2</SelectItem>
                <SelectItem value="1.0">v1.0</SelectItem>
              </SelectContent>
            </Select>
          </label>
          <label className="space-y-1.5 text-sm">
            <span className="font-medium">Safety rules version</span>
            <Select
              value={rulesVersion}
              onValueChange={(v) => v && setRulesVersion(v)}
            >
              <SelectTrigger className="w-full">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="0.4">v0.4 (current)</SelectItem>
                <SelectItem value="0.3">v0.3</SelectItem>
              </SelectContent>
            </Select>
          </label>
        </div>
        <DialogFooter>
          <Button
            onClick={() => {
              const next = rerunRequest(runId, {
                fromStage: stageKey,
                promptVersion,
                rulesVersion,
              });
              setOpen(false);
              if (!next) return;
              toast.success(
                next.id === runId
                  ? "A factory run is already in progress"
                  : `Started run ${nextRunNumber}`,
                {
                  description: `Instructions v${promptVersion} · Rules v${rulesVersion}`,
                }
              );
              navigate(`/requests/${next.id}?tab=work`);
            }}
          >
            Start another run
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
