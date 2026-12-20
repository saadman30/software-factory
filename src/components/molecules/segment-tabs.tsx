import type { ReactNode } from "react";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/atoms/ui/tabs";
import { cn } from "@/lib/utils";

export type SegmentItem<T extends string> = {
  value: T;
  label: string;
  count?: number;
  icon?: ReactNode;
};

export function SegmentTabs<T extends string>({
  value,
  onValueChange,
  items,
  children,
  className,
  listClassName,
}: {
  value: T;
  onValueChange: (value: T) => void;
  items: SegmentItem<T>[];
  children: ReactNode;
  className?: string;
  listClassName?: string;
}) {
  return (
    <Tabs
      value={value}
      onValueChange={(next) => next && onValueChange(next as T)}
      className={cn("gap-5", className)}
    >
      <TabsList
        className={cn(
          "h-auto w-full justify-start gap-1 overflow-x-auto rounded-xl bg-muted/80 p-1",
          listClassName
        )}
      >
        {items.map((item) => (
          <TabsTrigger
            key={item.value}
            value={item.value}
            className="h-9 flex-none rounded-lg px-3 text-sm data-active:bg-card data-active:shadow-soft"
          >
            {item.icon}
            {item.label}
            {item.count != null ? (
              <span className="tabular-nums text-muted-foreground">{item.count}</span>
            ) : null}
          </TabsTrigger>
        ))}
      </TabsList>
      {children}
    </Tabs>
  );
}

export { TabsContent as SegmentPanel };
