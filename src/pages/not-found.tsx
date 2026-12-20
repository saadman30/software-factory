import { Link } from "@/components/atoms/link";
import { EmptyState } from "@/components/molecules/empty-state";
import { EmptyMissingArt } from "@/components/atoms/illustrations";
import { PageTemplate } from "@/components/templates/page-layout";
import { Button } from "@/components/atoms/ui/button";

export function NotFoundPage() {
  return (
    <PageTemplate>
      <EmptyState
        illustration={<EmptyMissingArt />}
        title="Page not found"
        description="That address is not part of Plugin Factory. Go back home to see what needs attention."
        action={
          <Button nativeButton={false} render={<Link href="/" />}>
            Back to home
          </Button>
        }
      />
    </PageTemplate>
  );
}
