import { Link } from "@/components/link";
import { EmptyState } from "@/components/empty-state";
import { EmptyMissingArt } from "@/components/illustrations";
import { PageBody } from "@/components/page-header";
import { Button } from "@/components/ui/button";

export function NotFoundPage() {
  return (
    <PageBody>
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
    </PageBody>
  );
}
