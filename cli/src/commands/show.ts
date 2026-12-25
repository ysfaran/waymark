import { Argument, Command } from "commander";

import { selectDocuments } from "./selection.js";
import { renderVocabulary } from "./vocabulary.js";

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
        const selection = await selectDocuments(options);
        const categories = category ? [category] : showCategories;
        process.stdout.write(renderVocabulary(selection, categories));
      },
    );
}
