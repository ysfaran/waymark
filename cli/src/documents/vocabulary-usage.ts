import type { WaymarkDocument } from "./loading/load.js";

export function countVocabularyUsage(
  documents: WaymarkDocument[],
  category: "scopes" | "kinds" | "tags",
): Map<string, number> {
  const counts = new Map<string, number>();
  for (const document of documents) {
    const identifiers =
      category === "kinds" ? [document.kind] : document[category];
    for (const identifier of identifiers) {
      counts.set(identifier, (counts.get(identifier) ?? 0) + 1);
    }
  }
  return counts;
}
