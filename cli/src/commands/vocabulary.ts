import { countDocumentMetadataUsage } from "../documents/index.js";
import type { DocumentSelection } from "./selection.js";

const headings = { scopes: "Scopes", kinds: "Kinds", tags: "Tags" };

export function renderVocabulary(
  {
    configuration,
    documentScan,
    matchingDocuments,
    selectedScopes,
  }: DocumentSelection,
  categories: readonly (keyof typeof headings)[],
  { usedOnly = false } = {},
): string {
  const { kindUsageCounts, tagUsageCounts } =
    matchingDocuments.length === documentScan.documents.length
      ? documentScan
      : countDocumentMetadataUsage({
          documents: matchingDocuments,
          declaredKinds: configuration.kinds,
          declaredTags: configuration.tags,
        });
  const counts = {
    scopes: documentScan.scopeUsageCounts,
    kinds: kindUsageCounts,
    tags: tagUsageCounts,
  };

  let output = "";
  for (const category of categories) {
    // Scope counts always cover the repository, even for a scoped selection.
    const hideUnused =
      usedOnly || (category !== "scopes" && selectedScopes.length > 0);
    const values = configuration[category];
    output += `${headings[category]}:\n`;
    for (const identifier of [...values.keys()].sort()) {
      const count = counts[category].get(identifier) ?? 0;
      if (hideUnused && count === 0) continue;
      const noun = count === 1 ? "document" : "documents";
      const description = values
        .get(identifier)!
        .description.replaceAll(/\s+/g, " ")
        .trim();
      output += `  ${identifier} — ${description} (${count} ${noun})\n`;
    }
  }
  return output;
}
