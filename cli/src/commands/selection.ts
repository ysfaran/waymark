import { loadConfiguration } from "../configuration/index.js";
import { throwDiagnostics } from "../diagnostics.js";
import { filterDocuments, scanDocuments } from "../documents/index.js";

export type MetadataOptions = {
  scopes?: string[];
  kinds?: string[];
  tags?: string[];
};

type SelectionOptions = MetadataOptions & {
  requireTags?: string[];
  filter?: string;
  grep?: RegExp;
  grepInvert?: RegExp;
};

export type DocumentSelection = Awaited<ReturnType<typeof selectDocuments>>;

export async function selectDocuments(options: SelectionOptions) {
  const loadedConfiguration = await loadConfiguration(process.cwd());
  if (loadedConfiguration.kind === "invalid") {
    throwDiagnostics(loadedConfiguration.diagnostics);
  }

  const { configuration, rootPath } = loadedConfiguration;
  const metadata =
    options.filter === undefined
      ? {
          method: "filter-groups" as const,
          scopes: parseIdentifierOptions({
            optionName: "--scopes",
            values: options.scopes ?? [],
            declarations: configuration.scopes,
            declarationName: "scope",
          }),
          kinds: parseIdentifierOptions({
            optionName: "--kinds",
            values: options.kinds ?? [],
            declarations: configuration.kinds,
            declarationName: "kind",
          }),
          tags: parseIdentifierOptions({
            optionName: "--tags",
            values: options.tags ?? [],
            declarations: configuration.tags,
            declarationName: "tag",
          }),
          requiredTags: parseIdentifierOptions({
            optionName: "--require-tags",
            values: options.requireTags ?? [],
            declarations: configuration.tags,
            declarationName: "tag",
          }),
        }
      : {
          method: "filter-expression" as const,
          expression: options.filter,
        };
  const documentScan = await scanDocuments({ rootPath, configuration });
  if (documentScan.kind === "invalid") {
    throwDiagnostics(documentScan.diagnostics);
  }

  const matchingDocuments = filterDocuments({
    documents: documentScan.documents,
    configuration,
    criteria: {
      metadata,
      grep: options.grep,
      grepInvert: options.grepInvert,
    },
  });

  const selectedScopes =
    metadata.method === "filter-groups" ? [...metadata.scopes] : [];
  return { configuration, documentScan, matchingDocuments, selectedScopes };
}

function parseIdentifierOptions({
  optionName,
  values,
  declarations,
  declarationName,
}: {
  optionName: string;
  values: string[];
  declarations: Map<string, unknown>;
  declarationName: "scope" | "kind" | "tag";
}): Set<string> {
  const identifiers = new Set<string>();
  for (const value of values) {
    for (const identifier of value.split(",")) {
      if (identifier === "") {
        throw new Error(`${optionName} contains an empty identifier.`);
      }
      if (identifiers.has(identifier)) {
        throw new Error(
          `${optionName} contains duplicate identifier "${identifier}".`,
        );
      }
      if (!declarations.has(identifier)) {
        throw new Error(
          `${optionName} contains undeclared ${declarationName} "${identifier}".`,
        );
      }
      identifiers.add(identifier);
    }
  }
  return identifiers;
}
