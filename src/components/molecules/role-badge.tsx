import { Badge } from "@/components/atoms/ui/badge";
import { roleLabel } from "@/lib/copy";
import type { RequesterRole } from "@/lib/types";
import { cn } from "@/lib/utils";
import { roleIcon } from "@/lib/visuals";

export function RoleBadge({
  role,
  className,
}: {
  role: RequesterRole;
  className?: string;
}) {
  const Icon = roleIcon[role];
  return (
    <Badge variant="secondary" className={cn("gap-1 font-normal", className)}>
      <Icon className="size-3" aria-hidden="true" />
      {roleLabel[role]}
    </Badge>
  );
}
