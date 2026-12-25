import type { Configuration } from "../configuration/index.js";
import { throwDiagnostics } from "../diagnostics.js";
import { filterDocuments, type DocumentCriteria } from "./filter.js";
import {
  scanDocuments,
  type DocumentScanResult,
  type WaymarkDocument,
} from "./scan.js";

export type DocumentSelection = {
  configuration: Configuration;
  documentScan: Extract<DocumentScanResult, { kind: "valid" }>;
  matchingDocuments: WaymarkDocument[];
};

export async function selectDocuments({
  rootPath,
  configuration,
  criteria,
}: {
  rootPath: string;
  configuration: Configuration;
  criteria: DocumentCriteria;
}): Promise<DocumentSelection> {
  const documentScan = await scanDocuments({ rootPath, configuration });
  if (documentScan.kind === "invalid") {
    throwDiagnostics(documentScan.diagnostics);
  }

  const matchingDocuments = filterDocuments({
    documents: documentScan.documents,
    configuration,
    criteria,
  });
  return { configuration, documentScan, matchingDocuments };
}
