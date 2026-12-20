import { useState } from "react";
import { Link } from "@/components/atoms/link";
import { useSearchParams } from "react-router";
import { ArrowLeft, PenLine } from "lucide-react";
import { PageHeader, PageTemplate } from "@/components/templates/page-layout";
import { Card, CardContent } from "@/components/atoms/ui/card";
import { IntakeForm } from "@/components/organisms/intake-form";
import { Button } from "@/components/atoms/ui/button";

export function NewRunPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const from = searchParams.get("from") ?? undefined;
  const [lockArticle] = useState(() => Boolean(from));
  const requirementsHref = from
    ? `/new/requirements?from=${encodeURIComponent(from)}`
    : "/new/requirements";

  function setFrom(articleId: string) {
    setSearchParams(
      (prev) => {
        const params = new URLSearchParams(prev);
        if (articleId) params.set("from", articleId);
        else params.delete("from");
        return params;
      },
      { replace: true }
    );
  }

  return (
    <PageTemplate
      header={
        <PageHeader
          eyebrow="Work"
          title="New request"
          description="One description is enough. The factory will ask only what it still needs."
          icon={<PenLine className="size-5" aria-hidden="true" />}
          actions={
            <Button variant="outline" nativeButton={false} render={<Link href="/requests" />}>
              <ArrowLeft className="size-3.5" aria-hidden="true" />
              Back to requests
            </Button>
          }
        />
      }
    >
        <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_16rem]">
          <div className="max-w-3xl space-y-3">
            <Card>
              <CardContent className="pt-2">
                <IntakeForm
                  basedOnArticleId={from}
                  lockArticle={lockArticle}
                  onArticleChange={setFrom}
                />
              </CardContent>
            </Card>
            <p className="text-sm text-muted-foreground">
              Have a ticket or email instead?{" "}
              <Link href="/incoming" className="font-medium text-primary underline-offset-2 hover:underline">
                Open incoming
              </Link>
              . Need a tighter written goal, scope, and tests first?{" "}
              <Link href={requirementsHref} className="font-medium text-primary underline-offset-2 hover:underline">
                Write requirements first
              </Link>
            </p>
          </div>
          <aside className="surface-card hidden space-y-3 p-4 lg:block">
            <p className="text-sm text-muted-foreground">
              Need a written goal, scope, and tests first?
            </p>
            <Button
              variant="outline"
              className="w-full"
              nativeButton={false}
              render={<Link href={requirementsHref} />}
            >
              Write requirements first
            </Button>
          </aside>
        </div>
    </PageTemplate>
  );
}
