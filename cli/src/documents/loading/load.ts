import { lstat, readFile, realpath } from "node:fs/promises";
import { isAbsolute, join, relative, sep } from "node:path";

import {
  allowedConfigFileNames,
  type Configuration,
} from "../../configuration/index.js";
import { compareDiagnostics, type Diagnostic } from "../../diagnostics.js";
import { isErrorWithCode } from "../../utils/filesystem.js";
import { classifyDocument, type ClassifiedDocument } from "./classification.js";
import { collectCandidatePaths } from "./traversal.js";

export type WaymarkDocument = ClassifiedDocument & { path: string };

type DocumentLoadScope = {
  directoryPath: string;
  recursive: boolean;
};

export type DocumentLoadResult =
  | {
      kind: "valid";
      documents: WaymarkDocument[];
      unregisteredDocuments: string[];
    }
  | {
      kind: "invalid";
      diagnostics: Diagnostic[];
    };

export async function loadDocuments({
  rootPath,
  configuration,
  scope,
}: {
  rootPath: string;
  configuration: Configuration;
  scope?: DocumentLoadScope;
}): Promise<DocumentLoadResult> {
  const { rootPath: resolvedRootPath, scope: resolvedScope } =
    await resolveDocumentLoadScope({ rootPath, scope });
  const candidatePaths = await collectCandidatePaths({
    rootPath: resolvedRootPath,
    scope: resolvedScope,
    ignorePatterns: configuration.ignorePatterns,
  });
  const documents: WaymarkDocument[] = [];
  const diagnostics: Diagnostic[] = [];
  const unregisteredDocuments: string[] = [];

  for (const path of candidatePaths.sort(compareText)) {
    if (allowedConfigFileNames.some((fileName) => fileName === path)) continue;
    if (
      allowedConfigFileNames.some((fileName) => path.endsWith(`/${fileName}`))
    ) {
      diagnostics.push({
        path,
        field: "configuration",
        message: "Nested Waymark configurations are not allowed.",
      });
      continue;
    }

    const source = await readFile(join(resolvedRootPath, path), "utf8");
    const classification = classifyDocument({
      source,
      policy: configuration,
      path,
    });
    if (classification.kind === "unregistered") {
      unregisteredDocuments.push(path);
      continue;
    }
    if (classification.kind === "invalid") {
      diagnostics.push(...classification.diagnostics);
      continue;
    }

    documents.push({ path, ...classification.document });
  }

  if (diagnostics.length > 0) {
    return {
      kind: "invalid",
      diagnostics: diagnostics.sort(compareDiagnostics),
    };
  }

  return {
    kind: "valid",
    documents,
    unregisteredDocuments,
  };
}

async function resolveDocumentLoadScope({
  rootPath,
  scope,
}: {
  rootPath: string;
  scope: DocumentLoadScope | undefined;
}): Promise<{
  rootPath: string;
  scope: { relativeDirectoryPath: string; recursive: boolean } | undefined;
}> {
  if (!scope) return { rootPath, scope };

  let directoryStats;
  try {
    directoryStats = await lstat(scope.directoryPath);
  } catch (error: unknown) {
    if (isErrorWithCode(error, "ENOENT")) {
      throw new Error(`Directory does not exist: ${scope.directoryPath}`);
    }
    throw error;
  }
  if (!directoryStats.isDirectory()) {
    throw new Error(`Not a directory: ${scope.directoryPath}`);
  }

  const canonicalRootPath = await realpath(rootPath);
  const canonicalDirectoryPath = await realpath(scope.directoryPath);
  const relativeDirectoryPath = relative(
    canonicalRootPath,
    canonicalDirectoryPath,
  );
  if (
    relativeDirectoryPath !== "" &&
    (relativeDirectoryPath === ".." ||
      relativeDirectoryPath.startsWith(`..${sep}`) ||
      isAbsolute(relativeDirectoryPath))
  ) {
    throw new Error(
      `Directory is outside the configuration root: ${scope.directoryPath}`,
    );
  }

  return {
    rootPath: canonicalRootPath,
    scope: {
      relativeDirectoryPath,
      recursive: scope.recursive,
    },
  };
}

function compareText(left: string, right: string): number {
  return left < right ? -1 : left > right ? 1 : 0;
}
