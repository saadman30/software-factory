import { cn } from "@/lib/utils";

export function BrandMark({ className }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 36 36"
      className={cn("size-9 shrink-0", className)}
      aria-hidden="true"
    >
      <rect width="36" height="36" rx="10" className="fill-primary" />
      <rect
        x="7.5"
        y="8.5"
        width="14.5"
        height="19"
        rx="2.5"
        className="fill-primary-foreground"
      />
      <rect
        x="10.4"
        y="13"
        width="8.8"
        height="1.7"
        rx="0.85"
        className="fill-primary"
      />
      <rect
        x="10.4"
        y="16.6"
        width="6.8"
        height="1.7"
        rx="0.85"
        className="fill-primary/45"
      />
      <rect
        x="10.4"
        y="20.2"
        width="7.6"
        height="1.7"
        rx="0.85"
        className="fill-primary/45"
      />
      <circle cx="25.6" cy="24.4" r="6.5" className="fill-copper" />
      <path
        d="M23.1 24.5 24.9 26.3 28.3 22.6"
        fill="none"
        className="stroke-primary-foreground"
        strokeWidth="1.8"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

export function FormFlowMark({ className }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 28 28"
      className={cn("size-7 shrink-0", className)}
      aria-hidden="true"
    >
      <rect width="28" height="28" rx="8" className="fill-accent" />
      <rect
        x="6"
        y="6.5"
        width="16"
        height="4"
        rx="1.2"
        className="fill-primary/80"
      />
      <rect
        x="6"
        y="12"
        width="11"
        height="3.2"
        rx="1.1"
        className="fill-primary/45"
      />
      <rect
        x="6"
        y="16.8"
        width="13"
        height="3.2"
        rx="1.1"
        className="fill-primary/45"
      />
      <path
        d="M18.2 14.2h4.2M21 12.6 22.8 14.2 21 15.8"
        fill="none"
        className="stroke-primary"
        strokeWidth="1.4"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}
