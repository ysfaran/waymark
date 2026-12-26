import { Argument, Command } from "commander";

import { loadConfiguration } from "../configuration/index.js";
import { throwDiagnostics } from "../diagnostics.js";
import {
  countVocabularyUsage,
  filterDocuments,
  loadDocuments,
} from "../documents/index.js";
import { parseVocabularyIdentifiers, renderVocabulary } from "../vocabulary.js";

const showCategories = ["scopes", "kinds", "tags"] as const;

type ShowCategory = (typeof showCategories)[number];

type ShowOptions = {
  scopes?: string[];
};

export function createShowCommand(): Command {
  return new Command("show")
    .description("List declared scopes, kinds, and tags")
    .usage("[category] [options]")
    .addArgument(
      new Argument("[category]", "list only scopes, kinds, or tags").choices(
        showCategories,
      ),
    )
    .option("--scopes <scope...>", "select documents matching any scope")
    .addHelpText(
      "after",
      `
Separate scopes with spaces or commas, or repeat --scopes.
Put the category before --scopes. Each value after --scopes names a scope.
  waymark show tags --scopes backend frontend`,
    )
    .action(
      async (category: ShowCategory | undefined, options: ShowOptions) => {
        const loaded = await loadConfiguration(process.cwd());
        if (loaded.kind === "invalid") throwDiagnostics(loaded.diagnostics);
        const { rootPath, configuration } = loaded;
        const scopes = parseVocabularyIdentifiers(
          "--scopes",
          options.scopes,
          configuration,
        );
        const loadedDocuments = await loadDocuments({
          rootPath,
          configuration,
        });
        if (loadedDocuments.kind === "invalid")
          throwDiagnostics(loadedDocuments.diagnostics);

        const { documents } = loadedDocuments;
        const matchingDocuments =
          scopes.size === 0 || category === "scopes"
            ? documents
            : filterDocuments({
                documents,
                configuration,
                criteria: {
                  metadata: {
                    method: "filter-groups",
                    scopes,
                    kinds: new Set(),
                    tags: new Set(),
                    requiredTags: new Set(),
                  },
                },
              });
        const categories = category ? [category] : showCategories;
        for (const name of categories) {
          const counts = countVocabularyUsage(
            name === "scopes" ? documents : matchingDocuments,
            name,
          );
          process.stdout.write(
            renderVocabulary({
              configuration,
              category: name,
              counts,
              usedOnly: scopes.size > 0 && name !== "scopes",
            }),
          );
        }
      },
    );
}
