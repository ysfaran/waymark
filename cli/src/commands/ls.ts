import { resolve } from "node:path";

import { Command } from "commander";

import { loadConfiguration } from "../configuration/index.js";
import { throwDiagnostics } from "../diagnostics.js";
import { loadDocuments } from "../documents/index.js";

type LsOptions = {
  recursive?: boolean;
  unregistered?: boolean;
};

export function createLsCommand(): Command {
  return new Command("ls")
    .description("List Waymark Documents or Unregistered Documents")
    .argument(
      "[directory]",
      "directory to inspect (defaults to the current directory)",
    )
    .option("-R, --recursive", "inspect directories recursively")
    .option("-u, --unregistered", "list only unregistered documents")
    .action(async (directory: string | undefined, options: LsOptions) => {
      const loadedConfiguration = await loadConfiguration(process.cwd());
      if (loadedConfiguration.kind === "invalid") {
        throwDiagnostics(loadedConfiguration.diagnostics);
      }

      const rootPath = loadedConfiguration.rootPath;
      const loadedDocuments = await loadDocuments({
        rootPath,
        configuration: loadedConfiguration.configuration,
        scope: {
          directoryPath: resolve(process.cwd(), directory ?? "."),
          recursive: options.recursive === true,
        },
      });
      if (loadedDocuments.kind === "invalid") {
        throwDiagnostics(loadedDocuments.diagnostics);
      }

      const paths = options.unregistered
        ? loadedDocuments.unregisteredDocuments
        : loadedDocuments.documents.map((document) => document.path);
      const output = paths.join("\n");
      if (output !== "") process.stdout.write(`${output}\n`);
    });
}
