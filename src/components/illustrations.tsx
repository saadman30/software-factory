import type { ReactNode } from "react";
import { cn } from "@/lib/utils";

export function HomeHeroArt({ className }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 372 188"
      className={cn("h-auto w-full max-w-[24rem] drop-shadow-sm", className)}
      aria-hidden="true"
    >
      <rect width="372" height="188" rx="16" className="fill-card/90 stroke-border" strokeWidth="1.2" />
      <circle cx="338" cy="28" r="42" className="fill-primary/10" />
      <circle cx="28" cy="168" r="34" className="fill-copper/18" />

      <g>
        <rect
          x="16"
          y="22"
          width="96"
          height="144"
          rx="12"
          className="fill-card stroke-border"
          strokeWidth="1.2"
        />
        <rect x="28" y="36" width="42" height="6" rx="3" className="fill-primary/70" />
        <rect x="28" y="50" width="72" height="4" rx="2" className="fill-muted-foreground/25" />
        <rect x="28" y="64" width="72" height="18" rx="4" className="fill-muted" />
        <rect x="28" y="88" width="72" height="18" rx="4" className="fill-muted" />
        <rect x="28" y="116" width="40" height="12" rx="6" className="fill-primary" />
        <text
          x="64"
          y="150"
          textAnchor="middle"
          className="fill-muted-foreground"
          fontSize="9"
          fontFamily="ui-sans-serif, system-ui, sans-serif"
        >
          Request
        </text>
      </g>

      <path
        d="M118 90h20"
        className="stroke-primary/50"
        strokeWidth="2"
        strokeLinecap="round"
      />
      <path
        d="M132 84.5 138.5 90 132 95.5"
        fill="none"
        className="stroke-primary/50"
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
      />

      <g>
        <rect
          x="144"
          y="22"
          width="96"
          height="144"
          rx="12"
          className="fill-card stroke-border"
          strokeWidth="1.2"
        />
        <circle cx="192" cy="62" r="18" className="fill-primary/12" />
        <path
          d="M192 48.5v5.2M192 70.3v5.2M178.5 62h5.2M200.3 62h5.2M182.4 52.4l3.7 3.7M197.9 67.9l3.7 3.7M182.4 71.6l3.7-3.7M197.9 56.1l3.7-3.7"
          className="stroke-primary"
          strokeWidth="1.7"
          strokeLinecap="round"
        />
        <circle
          cx="192"
          cy="62"
          r="7"
          className="fill-card stroke-primary"
          strokeWidth="1.7"
        />
        <circle cx="192" cy="62" r="2.6" className="fill-primary" />
        <rect x="160" y="90" width="64" height="4" rx="2" className="fill-muted-foreground/25" />
        <rect x="160" y="100" width="52" height="4" rx="2" className="fill-muted-foreground/20" />
        <rect x="160" y="110" width="58" height="4" rx="2" className="fill-muted-foreground/20" />
        <rect x="160" y="122" width="30" height="8" rx="4" className="fill-emerald-500/70" />
        <text
          x="192"
          y="150"
          textAnchor="middle"
          className="fill-muted-foreground"
          fontSize="9"
          fontFamily="ui-sans-serif, system-ui, sans-serif"
        >
          Factory
        </text>
      </g>

      <path
        d="M246 90h20"
        className="stroke-primary/50"
        strokeWidth="2"
        strokeLinecap="round"
      />
      <path
        d="M260 84.5 266.5 90 260 95.5"
        fill="none"
        className="stroke-primary/50"
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
      />

      <g>
        <rect
          x="272"
          y="22"
          width="84"
          height="144"
          rx="12"
          className="fill-card stroke-border"
          strokeWidth="1.2"
        />
        <circle cx="314" cy="62" r="18" className="fill-emerald-500/15" />
        <path
          d="M305.8 62.6 311.4 68.2 323 54.8"
          fill="none"
          className="stroke-emerald-600 dark:stroke-emerald-400"
          strokeWidth="2.2"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        <rect x="286" y="90" width="56" height="4" rx="2" className="fill-muted-foreground/25" />
        <rect x="286" y="100" width="44" height="4" rx="2" className="fill-muted-foreground/20" />
        <rect x="286" y="122" width="56" height="12" rx="6" className="fill-primary/15" />
        <text
          x="314"
          y="150"
          textAnchor="middle"
          className="fill-muted-foreground"
          fontSize="9"
          fontFamily="ui-sans-serif, system-ui, sans-serif"
        >
          Review
        </text>
      </g>
    </svg>
  );
}

function EmptyFrame({
  className,
  children,
}: {
  className?: string;
  children: ReactNode;
}) {
  return (
    <svg
      viewBox="0 0 96 96"
      className={cn("size-20", className)}
      aria-hidden="true"
    >
      <rect width="96" height="96" rx="18" className="fill-muted" />
      {children}
    </svg>
  );
}

export function EmptyInboxArt({ className }: { className?: string }) {
  return (
    <EmptyFrame className={className}>
      <rect
        x="24"
        y="28"
        width="48"
        height="40"
        rx="8"
        className="fill-card stroke-border"
        strokeWidth="1.4"
      />
      <path
        d="M24 46h14l4 8h12l4-8h14"
        fill="none"
        className="stroke-primary/70"
        strokeWidth="1.8"
        strokeLinejoin="round"
      />
      <circle cx="66" cy="30" r="10" className="fill-emerald-500" />
      <path
        d="M61.6 30.2 64.6 33.2 70.6 26.8"
        fill="none"
        className="stroke-white"
        strokeWidth="1.8"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </EmptyFrame>
  );
}

export function EmptySearchArt({ className }: { className?: string }) {
  return (
    <EmptyFrame className={className}>
      <rect
        x="26"
        y="24"
        width="34"
        height="44"
        rx="6"
        className="fill-card stroke-border"
        strokeWidth="1.4"
      />
      <rect x="32" y="34" width="22" height="3" rx="1.5" className="fill-muted-foreground/30" />
      <rect x="32" y="42" width="16" height="3" rx="1.5" className="fill-muted-foreground/20" />
      <circle
        cx="58"
        cy="58"
        r="12"
        className="fill-card stroke-primary"
        strokeWidth="2"
      />
      <path
        d="M66.5 66.5 74 74"
        className="stroke-primary"
        strokeWidth="2.4"
        strokeLinecap="round"
      />
    </EmptyFrame>
  );
}

export function EmptyMissingArt({ className }: { className?: string }) {
  return (
    <EmptyFrame className={className}>
      <circle cx="48" cy="46" r="20" className="fill-card stroke-border" strokeWidth="1.4" />
      <path
        d="M48 30v4M48 58v4M32 46h4M60 46h4"
        className="stroke-muted-foreground/40"
        strokeWidth="1.6"
        strokeLinecap="round"
      />
      <path
        d="M48 46 56 36"
        className="stroke-primary"
        strokeWidth="2.2"
        strokeLinecap="round"
      />
      <circle cx="48" cy="46" r="2.4" className="fill-primary" />
    </EmptyFrame>
  );
}

