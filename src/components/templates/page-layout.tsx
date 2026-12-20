import type { ReactNode } from "react";
import { cn } from "@/lib/utils";

export function PageHeader({
  title,
  description,
  actions,
  eyebrow,
  icon,
  media,
}: {
  title: string;
  description?: string;
  actions?: ReactNode;
  eyebrow?: string;
  icon?: ReactNode;
  media?: ReactNode;
}) {
  return (
    <header className="border-b border-border/80 bg-card/55 backdrop-blur-sm">
      <div className="page-shell flex flex-col gap-5 py-6 lg:flex-row lg:items-end lg:justify-between lg:py-7">
        <div className="flex min-w-0 flex-1 items-start gap-3.5">
          {icon ? (
            <div className="mt-0.5 flex size-10 shrink-0 items-center justify-center rounded-xl bg-primary/10 text-primary ring-1 ring-primary/15">
              {icon}
            </div>
          ) : null}
          <div className="min-w-0 max-w-2xl">
            {eyebrow ? (
              <p className="mb-1.5 text-[11px] font-medium tracking-[0.18em] text-copper uppercase">
                {eyebrow}
              </p>
            ) : null}
            <h1 className="font-display text-pretty-heading text-[1.85rem] font-semibold text-foreground sm:text-4xl">
              {title}
            </h1>
            {description ? (
              <p className="mt-2 max-w-xl text-sm leading-relaxed text-muted-foreground sm:text-[15px]">
                {description}
              </p>
            ) : null}
            {actions && media ? (
              <div className="mt-4 flex flex-wrap items-center gap-2">{actions}</div>
            ) : null}
          </div>
        </div>
        {media ? <div className="hidden shrink-0 lg:block">{media}</div> : null}
        {actions && !media ? (
          <div className="flex shrink-0 flex-wrap items-center gap-2">{actions}</div>
        ) : null}
      </div>
    </header>
  );
}

export function PageBody({
  children,
  className,
}: {
  children: ReactNode;
  className?: string;
}) {
  return <div className={cn("page-shell space-y-6 py-6", className)}>{children}</div>;
}

export function PageTemplate({
  header,
  children,
  bodyClassName,
}: {
  header?: ReactNode;
  children: ReactNode;
  bodyClassName?: string;
}) {
  return (
    <>
      {header}
      <PageBody className={bodyClassName}>{children}</PageBody>
    </>
  );
}
