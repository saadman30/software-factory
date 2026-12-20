import { cn } from "@/lib/utils";

const palettes = [
  "bg-primary/12 text-primary",
  "bg-sky-500/15 text-sky-800 dark:text-sky-300",
  "bg-amber-500/15 text-amber-900 dark:text-amber-300",
  "bg-emerald-500/15 text-emerald-800 dark:text-emerald-300",
];

function initials(name: string) {
  return name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() ?? "")
    .join("");
}

function paletteFor(name: string) {
  let hash = 0;
  for (const char of name) hash = (hash + char.charCodeAt(0)) % palettes.length;
  return palettes[hash];
}

export function PersonAvatar({
  name,
  className,
}: {
  name: string;
  className?: string;
}) {
  return (
    <span
      className={cn(
        "inline-flex size-6 shrink-0 items-center justify-center rounded-full text-[10px] font-semibold",
        paletteFor(name),
        className
      )}
      aria-hidden="true"
      title={name}
    >
      {initials(name) || "?"}
    </span>
  );
}
