import type { DocumentSelection } from "./selection.js";

type DocumentMetadataUsageCounts = {
  scopeUsageCounts: Map<string, number>;
  kindUsageCounts: Map<string, number>;
  tagUsageCounts: Map<string, number>;
};

export function countDocumentMetadataUsage({
  configuration,
  documentScan,
  matchingDocuments,
}: DocumentSelection): DocumentMetadataUsageCounts {
  if (matchingDocuments.length === documentScan.documents.length) {
    return documentScan;
  }
  // Scope counts always cover the repository, even for a scoped selection.
  const { scopeUsageCounts } = documentScan;
  const kindUsageCounts = createUsageCounts(configuration.kinds);
  const tagUsageCounts = createUsageCounts(configuration.tags);

  for (const document of matchingDocuments) {
    incrementUsageCount(kindUsageCounts, document.kind);
    for (const tag of document.tags) {
      incrementUsageCount(tagUsageCounts, tag);
    }
  }

  return { scopeUsageCounts, kindUsageCounts, tagUsageCounts };
}

export function createUsageCounts(
  declarations: Map<string, unknown>,
): Map<string, number> {
  return new Map([...declarations.keys()].map((identifier) => [identifier, 0]));
}

export function incrementUsageCount(
  usageCounts: Map<string, number>,
  identifier: string,
): void {
  const currentCount = usageCounts.get(identifier);
  if (currentCount !== undefined) {
    usageCounts.set(identifier, currentCount + 1);
  }
}
