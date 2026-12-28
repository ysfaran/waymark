import type { Configuration } from "../configuration/index.js";
import { filterDocuments } from "./filter.js";
import type { WaymarkDocument } from "./loading/load.js";
import { countVocabularyUsage } from "./vocabulary-usage.js";

export type DiscoveryStep =
  | { kind: "choose-scopes"; scopes: Map<string, number> }
  | {
      kind: "narrow-results";
      kinds: Map<string, number>;
      tags: Map<string, number>;
    }
  | { kind: "read-documents"; documents: WaymarkDocument[] }
  | { kind: "no-matches"; canBroaden: boolean };

export function discoverNextStep({
  documents,
  configuration,
  scopes,
  kinds,
  tags,
}: {
  documents: WaymarkDocument[];
  configuration: Configuration;
  scopes: Set<string>;
  kinds: Set<string>;
  tags: Set<string>;
}): DiscoveryStep {
  const hasKindOrTag = kinds.size > 0 || tags.size > 0;
  if (
    configuration.enableScopes &&
    documents.length > 0 &&
    scopes.size === 0 &&
    !hasKindOrTag
  ) {
    return {
      kind: "choose-scopes",
      scopes: countVocabularyUsage(documents, "scopes"),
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
    };
  }
  if (matches.length <= 5 || hasKindOrTag) {
    return { kind: "read-documents", documents: matches };
  }
  return {
    kind: "narrow-results",
    kinds: countVocabularyUsage(matches, "kinds"),
    tags: countVocabularyUsage(matches, "tags"),
  };
}
