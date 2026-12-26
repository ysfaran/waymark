import type { Configuration } from "./configuration/index.js";

const headings = { scopes: "Scopes", kinds: "Kinds", tags: "Tags" };

const identifierLists = {
  "--scopes": { name: "scope", category: "scopes" },
  "--kinds": { name: "kind", category: "kinds" },
  "--tags": { name: "tag", category: "tags" },
  "--require-tags": { name: "tag", category: "tags" },
} as const;

// All three commands use the same list grammar and identifier diagnostics.
export function parseVocabularyIdentifiers(
  flag: keyof typeof identifierLists,
  values: string[] | undefined,
  configuration: Configuration,
): Set<string> {
  const { name, category } = identifierLists[flag];
  const declarations = configuration[category];
  const identifiers = new Set<string>();
  for (const value of values ?? []) {
    for (const identifier of value.split(",")) {
      if (identifier === "") {
        throw new Error(`${flag} contains an empty identifier.`);
      }
      if (identifiers.has(identifier)) {
        throw new Error(
          `${flag} contains duplicate identifier "${identifier}".`,
        );
      }
      if (!declarations.has(identifier)) {
        throw new Error(`${flag} contains undeclared ${name} "${identifier}".`);
      }
      identifiers.add(identifier);
    }
  }
  return identifiers;
}

type Category = keyof typeof headings;

export function renderVocabulary({
  configuration,
  category,
  counts,
  usedOnly = true,
}: {
  configuration: Configuration;
  category: Category;
  counts: Map<string, number>;
  usedOnly?: boolean;
}): string {
  const values = configuration[category];
  let output = `${headings[category]}:\n`;
  const entries = [...values].sort(([left], [right]) =>
    left < right ? -1 : left > right ? 1 : 0,
  );
  for (const [identifier, value] of entries) {
    const count = counts.get(identifier) ?? 0;
    if (usedOnly && count === 0) continue;
    const noun = count === 1 ? "document" : "documents";
    const description = value.description.replaceAll(/\s+/g, " ").trim();
    output += `  ${identifier} — ${description} (${count} ${noun})\n`;
  }
  return output;
}
