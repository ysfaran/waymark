import type { Configuration } from "../configuration/index.js";
import { filterDocuments } from "./filter.js";
import type { WaymarkDocument } from "./loading/load.js";
import { countVocabularyUsage } from "./vocabulary-usage.js";

export type DiscoveryScope = "automatic" | "repository" | Set<string>;

export type DiscoveryStep = { unscopedCountForHint: number } & (
  | { kind: "choose-scopes"; scopes: Map<string, number> }
  | {
      kind: "narrow-results";
      kinds: Map<string, number>;
      tags: Map<string, number>;
    }
  | { kind: "read-documents"; documents: WaymarkDocument[] }
  | { kind: "no-matches"; canBroaden: boolean }
);

export function determineDiscoveryStep({
  documents,
  configuration,
  scopeSelection,
  kinds,
  tags,
}: {
  documents: WaymarkDocument[];
  configuration: Configuration;
  scopeSelection: DiscoveryScope;
  kinds: Set<string>;
  tags: Set<string>;
}): DiscoveryStep {
  const hasKindOrTag = kinds.size > 0 || tags.size > 0;
  const start = scopeSelection === "automatic" && !hasKindOrTag;
  const scopes =
    scopeSelection instanceof Set ? scopeSelection : new Set<string>();
  const hasScopedDocuments = documents.some(
    (document) => document.scopes.length > 0,
  );
  const unscopedCountForHint =
    hasScopedDocuments && (start || scopes.size > 0)
      ? documents.filter((document) => document.scopes.length === 0).length
      : 0;

  if (start && hasScopedDocuments) {
    return {
      kind: "choose-scopes",
      scopes: countVocabularyUsage(documents, "scopes"),
      unscopedCountForHint,
    };
  }

  const matches = filterDocuments({
    documents,
    configuration,
    criteria: {
      metadata: {
        method: "filter-groups",
        scopes,
        kinds,
        tags,
        requiredTags: new Set(),
      },
    },
  });
  if (matches.length === 0) {
    return {
      kind: "no-matches",
      canBroaden: documents.length > 0,
      unscopedCountForHint,
    };
  }
  if (matches.length <= 5 || hasKindOrTag) {
    return { kind: "read-documents", documents: matches, unscopedCountForHint };
  }
  return {
    kind: "narrow-results",
    kinds: countVocabularyUsage(matches, "kinds"),
    tags: countVocabularyUsage(matches, "tags"),
    unscopedCountForHint,
  };
}
