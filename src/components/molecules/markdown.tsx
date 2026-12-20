import { parseMarkdown, renderInline } from "@/lib/markdown";
import { CheckCircle2, Circle } from "lucide-react";
import { cn } from "@/lib/utils";

export function Markdown({
  source,
  className,
}: {
  source: string;
  className?: string;
}) {
  const blocks = parseMarkdown(source);

  return (
    <div className={cn("space-y-3 text-sm leading-relaxed", className)}>
      {blocks.map((block, index) => {
        if (block.type === "heading") {
          const Tag = block.level === 1 ? "h2" : block.level === 2 ? "h3" : "h4";
          return (
            <Tag key={index} className="font-semibold tracking-tight">
              <Inline text={block.text} />
            </Tag>
          );
        }
        if (block.type === "code") {
          return (
            <pre
              key={index}
              className="overflow-x-auto rounded-md bg-muted/50 p-3 font-mono text-xs"
            >
              {block.text}
            </pre>
          );
        }
        if (block.type === "list") {
          return (
            <ul key={index} className="space-y-1.5">
              {block.items.map((item) => (
                <li key={item.text} className="flex items-start gap-2">
                  {item.checked == null ? (
                    <span className="mt-2 size-1.5 shrink-0 rounded-full bg-muted-foreground" />
                  ) : item.checked ? (
                    <CheckCircle2 className="mt-0.5 size-4 shrink-0 text-emerald-500" />
                  ) : (
                    <Circle className="mt-0.5 size-4 shrink-0 text-muted-foreground" />
                  )}
                  <span>
                    <Inline text={item.text} />
                  </span>
                </li>
              ))}
            </ul>
          );
        }
        return (
          <p key={index}>
            <Inline text={block.text} />
          </p>
        );
      })}
    </div>
  );
}

function Inline({ text }: { text: string }) {
  return (
    <>
      {renderInline(text).map((part, index) =>
        typeof part === "string" ? (
          <span key={index}>{part}</span>
        ) : part.type === "strong" ? (
          <strong key={index}>{part.text}</strong>
        ) : (
          <code key={index} className="rounded bg-muted px-1 py-0.5 font-mono text-[12px]">
            {part.text}
          </code>
        )
      )}
    </>
  );
}
