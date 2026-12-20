import type { ComponentProps } from "react";
import { Input } from "@/components/atoms/ui/input";
import { Textarea } from "@/components/atoms/ui/textarea";
import { cn } from "@/lib/utils";

export function SpecSectionLabel({
  children,
  className,
}: {
  children: string;
  className?: string;
}) {
  return (
    <div
      className={cn(
        "text-[11px] font-medium tracking-[0.14em] text-muted-foreground uppercase",
        className
      )}
    >
      {children}
    </div>
  );
}

export function SpecQuietInput({
  className,
  ...props
}: ComponentProps<typeof Input>) {
  return (
    <Input
      className={cn(
        "h-8 border-transparent bg-transparent px-1.5 shadow-none hover:bg-muted/50 focus-visible:bg-background dark:bg-transparent",
        className
      )}
      {...props}
    />
  );
}

export function SpecQuietTextarea({
  className,
  ...props
}: ComponentProps<typeof Textarea>) {
  return (
    <Textarea
      className={cn(
        "min-h-0 resize-none border-transparent bg-transparent px-1.5 py-1 shadow-none hover:bg-muted/40 focus-visible:bg-background dark:bg-transparent",
        className
      )}
      {...props}
    />
  );
}

export function SpecSelect({
  className,
  ...props
}: ComponentProps<"select">) {
  return (
    <select
      className={cn(
        "h-8 rounded-lg border border-transparent bg-muted/50 px-2 text-sm outline-none hover:bg-muted focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50",
        className
      )}
      {...props}
    />
  );
}
