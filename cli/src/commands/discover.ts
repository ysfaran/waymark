import { Command } from "commander";

import {
  selectDocuments,
  type MetadataOptions,
  type DocumentSelection,
} from "./selection.js";
import { renderVocabulary } from "./vocabulary.js";

type DiscoverOptions = MetadataOptions & { all?: boolean };

const fallback =
  "If no descriptions fit your task or the documents leave a question unanswered, try waymark find --grep '<task terms>' across the repository.\n";

export function createDiscoverCommand(): Command {
  return new Command("discover")
    .description("Guide agents to relevant Waymark Documents")
    .option("--all", "skip scope selection and include unscoped documents")
    .option(
      "--scopes <scope...>",
      "match any scope (cannot combine with --all)",
    )
    .option("--kinds <kind...>", "match any kind and list matching files")
    .option("--tags <tag...>", "match any tag and list matching files")
    .addHelpText(
      "after",
      `
Start with waymark discover and follow the printed guidance.
Separate list values with spaces or commas, or repeat the option.
Each supplied option group must match.
  waymark discover --scopes payments support --tags refunds`,
    )
    .action(async (options: DiscoverOptions) => {
      if (options.all && options.scopes) {
        throw new Error("--all cannot be combined with --scopes.");
      }

      const selection = await selectDocuments(options);
      process.stdout.write(renderDiscovery(selection, options));
    });
}

function renderDiscovery(
  selection: DocumentSelection,
  options: DiscoverOptions,
): string {
  const { documents, scopeUsageCounts } = selection.documentScan;
  const exampleScope = [...scopeUsageCounts].find(
    ([, count]) => count > 0,
  )?.[0];
  const bare =
    !options.all && !options.scopes && !options.kinds && !options.tags;
  let output: string;
  if (bare && exampleScope) {
    output =
      renderVocabulary(selection, ["scopes"], { usedOnly: true }) +
      "\nChoose one or more scopes that fit your task. For example, run\n" +
      `  waymark discover --scopes ${exampleScope}\n`;
  } else {
    output = renderMatches(selection, options);
  }

  const unscoped =
    exampleScope && (bare || options.scopes)
      ? documents.filter((document) => document.scopes.length === 0).length
      : 0;
  if (unscoped > 0) {
    const noun = unscoped === 1 ? "document" : "documents";
    output += `\nTo include ${unscoped} unscoped ${noun}, run\n  waymark discover --all\n`;
  } else if (documents.length > 0 && selection.matchingDocuments.length === 0) {
    output += "  waymark discover --all\n";
  }
  return output + "\n" + fallback;
}

function renderMatches(
  selection: DocumentSelection,
  options: DiscoverOptions,
): string {
  const { matchingDocuments, documentScan, selectedScopes } = selection;
  const first = matchingDocuments[0];
  if (!first) {
    return documentScan.documents.length > 0
      ? "No matching Waymark Documents. Broaden the selection by removing filters.\n"
      : "No matching Waymark Documents.\n";
  }

  if (matchingDocuments.length <= 5 || options.kinds || options.tags) {
    const files = matchingDocuments
      .map(
        ({ path, description }) =>
          `${path} — ${description.replaceAll(/\s+/g, " ").trim()}`,
      )
      .join("\n");
    return (
      files +
      "\n\nRead the relevant files and proceed if they cover your task.\n"
    );
  }

  const hasTags = matchingDocuments.some(
    (document) => document.tags.length > 0,
  );
  const vocabulary = renderVocabulary(
    selection,
    hasTags ? ["kinds", "tags"] : ["kinds"],
    { usedOnly: true },
  );
  const filters = hasTags ? "--kinds, --tags, or both" : "--kinds";
  const scopeArgs = options.scopes
    ? ` --scopes ${selectedScopes.join(" ")}`
    : options.all
      ? " --all"
      : "";
  return (
    vocabulary +
    `\nChoose ${filters} to list matching files. For example, run\n` +
    `  waymark discover${scopeArgs} --kinds ${first.kind}\n`
  );
}
