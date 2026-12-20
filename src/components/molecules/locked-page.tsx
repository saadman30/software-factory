import { Link } from "@/components/atoms/link";
import { Shield } from "lucide-react";
import { Button } from "@/components/atoms/ui/button";
import { EmptyState } from "@/components/molecules/empty-state";
import { PageTemplate } from "@/components/templates/page-layout";
import { useFactory } from "@/providers/factory-provider";
import { paths } from "@/lib/paths";

export function LockedPage({
  title,
  reason,
}: {
  title: string;
  reason: string;
}) {
  const { currentUser } = useFactory();
  return (
    <PageTemplate>
      <EmptyState
        illustration={<Shield className="size-10 text-muted-foreground" />}
        title={title}
        description={`${reason} You are signed in as ${currentUser.name} (${currentUser.title}).`}
        action={
          <Button variant="outline" nativeButton={false} render={<Link href={paths.home} />}>
            Back to inbox
          </Button>
        }
      />
    </PageTemplate>
  );
}
