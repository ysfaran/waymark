import type { Configuration } from "../configuration/index.js";
import {
  countDocumentMetadataUsage,
  type DocumentSelection,
} from "../documents/index.js";

const headings = { scopes: "Scopes", kinds: "Kinds", tags: "Tags" };

const identifierLists = {
  "--scopes": { name: "scope", category: "scopes" },
  "--kinds": { name: "kind", category: "kinds" },
  "--tags": { name: "tag", category: "tags" },
  "--require-tags": { name: "tag", category: "tags" },
} as const;

// All three commands use the same list grammar and identifier diagnostics.
export function parseIdentifierList(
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
  selection,
  categories,
  usedOnly = categories,
}: {
  selection: DocumentSelection;
  categories: readonly Category[];
  usedOnly?: readonly Category[];
}): string {
  const { scopeUsageCounts, kindUsageCounts, tagUsageCounts } =
    countDocumentMetadataUsage(selection);
  const counts = {
    scopes: scopeUsageCounts,
    kinds: kindUsageCounts,
    tags: tagUsageCounts,
  };

  let output = "";
  for (const category of categories) {
    const hideUnused = usedOnly.includes(category);
    const values = selection.configuration[category];
    output += `${headings[category]}:\n`;
    const entries = [...values].sort(([left], [right]) =>
      left < right ? -1 : left > right ? 1 : 0,
    );
    for (const [identifier, value] of entries) {
      const count = counts[category].get(identifier) ?? 0;
      if (hideUnused && count === 0) continue;
      const noun = count === 1 ? "document" : "documents";
      const description = value.description.replaceAll(/\s+/g, " ").trim();
      output += `  ${identifier} — ${description} (${count} ${noun})\n`;
    }
  }
  return output;
}
