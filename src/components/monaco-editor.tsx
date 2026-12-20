import { lazy, Suspense } from "react";
import { useTheme } from "@/components/theme-provider";

const Editor = lazy(() => import("@monaco-editor/react"));

export function MonacoEditor({
  value,
  onChange,
  language = "php",
  readOnly = false,
  height = "100%",
}: {
  value: string;
  onChange?: (value: string) => void;
  language?: string;
  readOnly?: boolean;
  height?: string | number;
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
      <Editor
        value={value}
        onChange={(v) => onChange?.(v ?? "")}
        language={language}
        theme={resolvedTheme === "light" ? "light" : "vs-dark"}
        height={height}
        options={{
          readOnly,
          minimap: { enabled: false },
          fontSize: 12,
          scrollBeyondLastLine: false,
          automaticLayout: true,
          wordWrap: "on",
        }}
      />
    </Suspense>
  );
}
