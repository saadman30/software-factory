import { lazy, Suspense } from "react";
import { useTheme } from "@/components/theme-provider";

const DiffEditor = lazy(() =>
  import("@monaco-editor/react").then((m) => ({ default: m.DiffEditor }))
);

export function MonacoDiff({
  original,
  modified,
  language = "php",
}: {
  original: string;
  modified: string;
  language?: string;
}) {
  const { resolvedTheme } = useTheme();
  return (
    <Suspense
      fallback={
        <div className="flex h-full items-center justify-center text-xs text-muted-foreground">
          Loading editor…
        </div>
      }
    >
      <DiffEditor
        original={original}
        modified={modified}
        language={language}
        theme={resolvedTheme === "light" ? "light" : "vs-dark"}
        options={{
          readOnly: true,
          renderSideBySide: true,
          minimap: { enabled: false },
          fontSize: 12,
          scrollBeyondLastLine: false,
          automaticLayout: true,
        }}
        height="100%"
      />
    </Suspense>
  );
}
