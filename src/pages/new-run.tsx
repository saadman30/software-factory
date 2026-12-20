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
          description={
            from
              ? "Describe what should change on this living spec. The new request stays linked to it, and merge publishes the next version."
              : "Describe a FormFlow change in plain language. The factory will ask follow-up questions, then plan, write, and check the change."
          }
          icon={<PenLine className="size-5" aria-hidden="true" />}
          actions={
            <Button variant="outline" nativeButton={false} render={<Link href="/runs" />}>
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
            <p className="text-[11px] font-medium tracking-[0.16em] text-copper uppercase">
              After you send
            </p>
            <ol className="space-y-3 text-sm">
              <li>
                <p className="font-medium">1. Clarify</p>
                <p className="text-muted-foreground">The factory asks only what it still needs.</p>
              </li>
              <li>
                <p className="font-medium">2. Approve the plan</p>
                <p className="text-muted-foreground">A person reads the plan before any code is written.</p>
              </li>
              <li>
                <p className="font-medium">3. You review and release</p>
                <p className="text-muted-foreground">A checked pull request comes back, then Releases ships it.</p>
              </li>
            </ol>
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
