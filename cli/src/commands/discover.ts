import { Command } from "commander";

import {
  loadConfiguration,
  type Configuration,
} from "../configuration/index.js";
import { throwDiagnostics } from "../diagnostics.js";
import {
  discoverNextStep,
  loadDocuments,
  type DiscoveryScope,
  type DiscoveryStep,
} from "../documents/index.js";
import { parseVocabularyIdentifiers, renderVocabulary } from "../vocabulary.js";

type DiscoverOptions = {
  all?: boolean;
  scopes?: string[];
  kinds?: string[];
  tags?: string[];
};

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

      const loaded = await loadConfiguration(process.cwd());
      if (loaded.kind === "invalid") throwDiagnostics(loaded.diagnostics);
      const { rootPath, configuration } = loaded;
      const scopes = parseVocabularyIdentifiers(
        "--scopes",
        options.scopes,
        configuration,
      );
      const kinds = parseVocabularyIdentifiers(
        "--kinds",
        options.kinds,
        configuration,
      );
      const tags = parseVocabularyIdentifiers(
        "--tags",
        options.tags,
        configuration,
      );
      const loadedDocuments = await loadDocuments({ rootPath, configuration });
      if (loadedDocuments.kind === "invalid")
        throwDiagnostics(loadedDocuments.diagnostics);

      let scopeSelection: DiscoveryScope = "automatic";
      let scopeArgs = "";
      if (options.all) {
        scopeSelection = "repository";
        scopeArgs = " --all";
      } else if (scopes.size > 0) {
        scopeSelection = scopes;
        scopeArgs = ` --scopes ${[...scopes].join(" ")}`;
      }

      const step = discoverNextStep({
        documents: loadedDocuments.documents,
        configuration,
        scopeSelection,
        kinds,
        tags,
      });
      let output = renderDiscoveryStep(step, configuration, scopeArgs);
      const { unscopedCountForHint } = step;
      if (unscopedCountForHint > 0) {
        const noun = unscopedCountForHint === 1 ? "document" : "documents";
        output += `\nTo include ${unscopedCountForHint} unscoped ${noun}, run\n  waymark discover --all\n`;
      } else if (step.kind === "no-matches" && step.canBroaden) {
        output += "  waymark discover --all\n";
      }
      process.stdout.write(output + "\n" + fallback);
    });
}

function renderDiscoveryStep(
  step: DiscoveryStep,
  configuration: Configuration,
  scopeArgs: string,
): string {
  switch (step.kind) {
    case "choose-scopes": {
      const exampleScope = [...configuration.scopes.keys()].find((scope) =>
        step.scopes.has(scope),
      );
      return (
        renderVocabulary({
          configuration,
          category: "scopes",
          counts: step.scopes,
        }) +
        "\nChoose one or more scopes that fit your task. For example, run\n" +
        `  waymark discover --scopes ${exampleScope}\n`
      );
    }
    case "narrow-results": {
      const [exampleKind] = step.kinds.keys();
      let vocabulary = renderVocabulary({
        configuration,
        category: "kinds",
        counts: step.kinds,
      });
      const hasTags = step.tags.size > 0;
      if (hasTags) {
        vocabulary += renderVocabulary({
          configuration,
          category: "tags",
          counts: step.tags,
        });
      }
      const filters = hasTags ? "--kinds, --tags, or both" : "--kinds";
      return (
        vocabulary +
        `\nChoose ${filters} to list matching files. For example, run\n` +
        `  waymark discover${scopeArgs} --kinds ${exampleKind}\n`
      );
    }
    case "read-documents": {
      const files = step.documents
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
    case "no-matches":
      return step.canBroaden
        ? "No matching Waymark Documents. Broaden the selection by removing filters.\n"
        : "No matching Waymark Documents.\n";
  }
}
