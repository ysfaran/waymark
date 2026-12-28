import { parse } from "yaml";

export function parseFrontmatter(
  source: string,
):
  | { kind: "none" }
  | { kind: "malformed" }
  | { kind: "parsed"; value: unknown; body: string } {
  if (!source.startsWith("---\n") && !source.startsWith("---\r\n")) {
    return { kind: "none" };
  }

  const match = /^---\r?\n([\s\S]*?)^---[ \t]*(?:\r?\n|$)/m.exec(source);
  if (!match) return { kind: "malformed" };

  try {
    return {
      kind: "parsed",
      value: parse(match[1]) as unknown,
      body: source.slice(match[0].length),
    };
  } catch {
    return { kind: "malformed" };
  }
}
