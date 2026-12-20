export type MarkdownBlock =
  | { type: "heading"; level: 1 | 2 | 3; text: string }
  | { type: "paragraph"; text: string }
  | { type: "list"; items: { text: string; checked?: boolean }[] }
  | { type: "code"; text: string };

export function parseMarkdown(source: string): MarkdownBlock[] {
  const lines = source.replace(/\r\n/g, "\n").split("\n");
  const blocks: MarkdownBlock[] = [];
  let index = 0;

  while (index < lines.length) {
    const line = lines[index] ?? "";
    if (!line.trim()) {
      index += 1;
      continue;
    }

    const heading = /^(#{1,3})\s+(.+)$/.exec(line);
    if (heading) {
      blocks.push({
        type: "heading",
        level: heading[1]!.length as 1 | 2 | 3,
        text: heading[2]!,
      });
      index += 1;
      continue;
    }

    if (line.startsWith("```")) {
      const body: string[] = [];
      index += 1;
      while (index < lines.length && !lines[index]!.startsWith("```")) {
        body.push(lines[index]!);
        index += 1;
      }
      blocks.push({ type: "code", text: body.join("\n") });
      index += 1;
      continue;
    }

    if (/^\s*([-*]|\d+\.|- \[[ xX]\])\s+/.test(line) || /^\s*- \[[ xX]\]\s+/.test(line)) {
      const items: { text: string; checked?: boolean }[] = [];
      while (index < lines.length && /^\s*([-*]|\d+\.|- \[[ xX]\])\s+/.test(lines[index] ?? "")) {
        const raw = lines[index]!.replace(/^\s*([-*]|\d+\.)\s+/, "");
        const check = /^\[([ xX])\]\s+(.*)$/.exec(raw);
        if (check) items.push({ text: check[2]!, checked: check[1]!.toLowerCase() === "x" });
        else items.push({ text: raw });
        index += 1;
      }
      blocks.push({ type: "list", items });
      continue;
    }

    const paragraph: string[] = [line];
    index += 1;
    while (
      index < lines.length &&
      lines[index]!.trim() &&
      !/^(#{1,3})\s+/.test(lines[index]!) &&
      !/^\s*([-*]|\d+\.|- \[[ xX]\])\s+/.test(lines[index]!) &&
      !lines[index]!.startsWith("```")
    ) {
      paragraph.push(lines[index]!);
      index += 1;
    }
    blocks.push({ type: "paragraph", text: paragraph.join(" ") });
  }

  return blocks;
}

export function renderInline(text: string): Array<string | { type: "strong" | "code"; text: string }> {
  const parts: Array<string | { type: "strong" | "code"; text: string }> = [];
  const pattern = /(\*\*[^*]+\*\*|`[^`]+`)/g;
  let last = 0;
  for (const match of text.matchAll(pattern)) {
    const start = match.index ?? 0;
    if (start > last) parts.push(text.slice(last, start));
    const token = match[0];
    if (token.startsWith("**")) parts.push({ type: "strong", text: token.slice(2, -2) });
    else parts.push({ type: "code", text: token.slice(1, -1) });
    last = start + token.length;
  }
  if (last < text.length) parts.push(text.slice(last));
  return parts;
}
