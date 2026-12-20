import { Link } from "@/components/atoms/link";
import { Library } from "lucide-react";
import { Button } from "@/components/atoms/ui/button";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/atoms/ui/select";
import { useRuns } from "@/providers/runs-provider";
import { knowledgeAreaLabel } from "@/lib/knowledge";
import type { KnowledgeArticle } from "@/lib/types";

export function KnowledgeSourceBanner({
  articleId,
  action,
}: {
  articleId: string;
  action?: "learn" | "change";
}) {
  const { getKnowledgeArticle } = useRuns();
  const article = getKnowledgeArticle(articleId);
  if (!article) return null;

  return (
    <div className="rounded-xl border border-border bg-card px-4 py-3 text-sm">
      <p className="font-medium">
        {action === "change" ? "Writing a change from" : "Changes current spec"}{" "}
        <Link
          href={`/knowledge/${article.id}`}
          className="text-primary underline-offset-2 hover:underline"
        >
          {article.title}
        </Link>
      </p>
      <p className="mt-1 text-muted-foreground">
        Version {article.currentVersion}. {article.summary}
      </p>
      <Button
        size="sm"
        variant="outline"
        className="mt-2"
        nativeButton={false}
        render={<Link href={`/knowledge/${article.id}`} />}
      >
        Open current behavior
      </Button>
    </div>
  );
}

export function KnowledgeArticlePicker({
  value,
  onChange,
}: {
  value: string;
  onChange: (articleId: string) => void;
}) {
  const { getKnowledge } = useRuns();
  const articles = getKnowledge().articles.filter((article) => article.status === "current");
  const selected = articles.find((article) => article.id === value);

  return (
    <label className="block space-y-1.5 text-sm">
      <span className="flex items-center gap-2 font-medium">
        <Library className="size-4 text-primary" aria-hidden="true" />
        Start from current behavior
      </span>
      <span className="block text-xs text-muted-foreground">
        Required unless this is a new capability. Confirm the match before the request can run. Merge publishes the next version.
      </span>
      <Select
        value={value || "none"}
        onValueChange={(next) => onChange(!next || next === "none" ? "" : next)}
      >
        <SelectTrigger className="h-10 w-full" aria-label="Start from current behavior">
          <SelectValue>
            {selected ? selected.title : "Something new"}
          </SelectValue>
        </SelectTrigger>
        <SelectContent>
          <SelectItem value="none">Something new</SelectItem>
          {articles.map((article) => (
            <SelectItem key={article.id} value={article.id}>
              {article.title}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
      {selected ? <SelectedSpecHint article={selected} /> : null}
    </label>
  );
}

function SelectedSpecHint({ article }: { article: KnowledgeArticle }) {
  return (
    <p className="text-xs text-muted-foreground">
      {knowledgeAreaLabel[article.area]} · Version {article.currentVersion}. Current behavior is filled in from this spec.
    </p>
  );
}
