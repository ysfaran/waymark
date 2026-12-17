import fs from "node:fs";
import { mkdir, writeFile } from "node:fs/promises";
import { syncBuiltinESMExports } from "node:module";
import { join, relative, sep } from "node:path";

import { expect, vi } from "vitest";

import { integrationTest } from "../cli-test-fixture.js";
import { loadConfiguration } from "../configuration/index.js";
import { scanDocuments, type DocumentScanResult } from "./scan.js";

type Scan = (
  rootPath: string,
  directory?: string,
  recursive?: boolean,
) => Promise<{ result: DocumentScanResult; reads: string[] }>;

const scanTest = integrationTest.extend<{ scan: Scan }>({
  scan: async ({ onTestFinished }, use) => {
    // The walker imports named fs functions. Keep the spies visible to ESM callers.
    const readdir = vi.spyOn(fs, "readdir");
    onTestFinished(() => {
      readdir.mockRestore();
      syncBuiltinESMExports();
    });
    const readdirSync = vi.spyOn(fs, "readdirSync");
    onTestFinished(() => {
      readdirSync.mockRestore();
      syncBuiltinESMExports();
    });
    syncBuiltinESMExports();

    await use(async (rootPath, directory, recursive = true) => {
      const loaded = await loadConfiguration(rootPath);
      if (loaded.kind === "invalid")
        throw new Error("Invalid test configuration");
      readdir.mockClear();
      readdirSync.mockClear();
      const result = await scanDocuments({
        ...loaded,
        scope: directory
          ? { directoryPath: join(rootPath, directory), recursive }
          : undefined,
      });
      const reads = [...readdir.mock.calls, ...readdirSync.mock.calls].map(
        ([path]) =>
          relative(loaded.rootPath, String(path)).split(sep).join("/"),
      );
      return { result, reads: reads.sort() };
    });
  },
});

const configuration = "kinds: {guide: Guides}\ntags: {}\n";
const document = "---\nkind: guide\ndescription: A guide\n---\n";

for (const pattern of ["Saved/*", "Saved/**", "Saved/"]) {
  scanTest(
    `does not enter ignored children when Git excludes ${pattern}`,
    async ({ temporaryRepositoryPath: rootPath, scan }) => {
      await mkdir(join(rootPath, "Saved/Logs/Deep"), { recursive: true });
      await writeFile(join(rootPath, "waymark.yml"), configuration);
      await writeFile(join(rootPath, ".gitignore"), pattern + "\n");
      await writeFile(join(rootPath, "visible.md"), document);
      await writeFile(join(rootPath, "Saved/Logs/Deep/ignored.md"), document);
      await writeFile(join(rootPath, "Saved/Logs/.gitignore"), "!Deep/\n");
      await writeFile(join(rootPath, "Saved/Logs/waymark.yaml"), "");

      const { result, reads } = await scan(rootPath);
      expect(result).toMatchObject({
        kind: "valid",
        documents: [{ path: "visible.md" }],
      });
      expect(reads).toEqual(pattern === "Saved/" ? [""] : ["", "Saved"]);
    },
  );
}

scanTest(
  "visits a re-included directory once and applies nested ignore rules before descending",
  async ({ temporaryRepositoryPath: rootPath, scan }) => {
    await mkdir(join(rootPath, "Saved/Logs/Deep"), { recursive: true });
    await mkdir(join(rootPath, "Saved/Logs/Hidden"));
    await mkdir(join(rootPath, "Saved/Other"));
    await writeFile(join(rootPath, "waymark.yml"), configuration);
    await writeFile(join(rootPath, ".gitignore"), "Saved/*\n!Saved/Logs/\n");
    await writeFile(join(rootPath, "Saved/Logs/.gitignore"), "/*\n!/Deep/\n");
    await writeFile(join(rootPath, "Saved/Logs/Deep/visible.md"), document);
    await writeFile(join(rootPath, "Saved/Logs/Hidden/waymark.yml"), "");

    const { result, reads } = await scan(rootPath);
    expect(reads).toEqual(["", "Saved", "Saved/Logs", "Saved/Logs/Deep"]);
    expect(result).toMatchObject({
      kind: "valid",
      documents: [{ path: "Saved/Logs/Deep/visible.md" }],
    });

    await writeFile(join(rootPath, "Saved/Logs/Deep/waymark.yaml"), "");
    expect((await scan(rootPath)).result).toMatchObject({
      kind: "invalid",
      diagnostics: [
        { path: "Saved/Logs/Deep/waymark.yaml", field: "configuration" },
      ],
    });
  },
);

scanTest(
  "scoped scans inherit Git rules above the configuration and honor nested negations",
  async ({ temporaryRepositoryPath, scan }) => {
    const rootPath = join(temporaryRepositoryPath, "project");
    await mkdir(join(temporaryRepositoryPath, ".git"));
    await mkdir(join(rootPath, "Saved/Logs"), { recursive: true });
    await mkdir(join(rootPath, "Saved/Other"));
    await writeFile(
      join(temporaryRepositoryPath, ".gitignore"),
      "project/Saved/*\n*.md\n",
    );
    await writeFile(join(rootPath, "waymark.yml"), configuration);
    await writeFile(
      join(rootPath, "Saved/.gitignore"),
      "!Logs/\n!visible.md\n",
    );
    await writeFile(join(rootPath, "Saved/Logs/hidden.md"), document);
    await writeFile(join(rootPath, "Saved/Logs/visible.md"), document);

    expect(await scan(rootPath, "Saved/Other")).toMatchObject({
      reads: [],
      result: { kind: "valid", documents: [] },
    });
    expect(await scan(rootPath, "Saved/Logs")).toMatchObject({
      reads: ["Saved/Logs"],
      result: { kind: "valid", documents: [{ path: "Saved/Logs/visible.md" }] },
    });
  },
);

scanTest(
  "a globstar after a literal prefix matches zero or more directories without losing its anchor",
  async ({ temporaryRepositoryPath: rootPath, scan }) => {
    await mkdir(join(rootPath, "docs/alpha/deep"), { recursive: true });
    await writeFile(
      join(rootPath, "waymark.yml"),
      configuration + 'ignore: ["docs/a**/draft.md"]\n',
    );
    await writeFile(join(rootPath, ".gitignore"), "docs/a**/private/\n");
    await mkdir(join(rootPath, "docs/alpha/deep/private"));
    await writeFile(
      join(rootPath, "docs/.gitignore"),
      "a**/waymark.yml\na**/hidden.md\nkeep.md\n!a**/keep.md\na*/single.md\n",
    );
    for (const path of [
      "docs/alpha/deep/waymark.yml",
      "docs/alpha/deep/draft.md",
      "docs/alpha/deep/hidden.md",
      "docs/ahidden.md",
      "docs/alpha/deep/keep.md",
      "docs/alpha/deep/ahidden.md",
      "docs/alpha/deep/single.md",
    ]) {
      await writeFile(join(rootPath, path), document);
    }

    expect(await scan(rootPath)).toMatchObject({
      reads: ["", "docs", "docs/alpha", "docs/alpha/deep"],
      result: {
        kind: "valid",
        documents: [
          { path: "docs/alpha/deep/ahidden.md" },
          { path: "docs/alpha/deep/keep.md" },
          { path: "docs/alpha/deep/single.md" },
        ],
      },
    });
  },
);

scanTest(
  "Waymark rules prune matching directories unless a later rule restores them",
  async ({ temporaryRepositoryPath: rootPath, scan }) => {
    await mkdir(join(rootPath, "Saved/Logs"), { recursive: true });
    await mkdir(join(rootPath, "Saved/Other"));
    await writeFile(
      join(rootPath, "waymark.yml"),
      configuration + 'ignore: ["Saved/*"]\n',
    );
    await writeFile(join(rootPath, "Saved/hidden.md"), document);
    await writeFile(join(rootPath, "Saved/Logs/visible.md"), document);

    expect(await scan(rootPath)).toMatchObject({
      reads: ["", "Saved"],
      result: { kind: "valid", documents: [] },
    });

    await writeFile(
      join(rootPath, "waymark.yml"),
      configuration +
        'ignore: ["Saved/*", "!Saved/Logs/", "!Saved/Other/guide.md"]\n',
    );
    expect(await scan(rootPath, "Saved/Other")).toMatchObject({
      reads: [],
      result: { kind: "valid", documents: [] },
    });
    expect(await scan(rootPath)).toMatchObject({
      reads: ["", "Saved", "Saved/Logs"],
      result: { kind: "valid", documents: [{ path: "Saved/Logs/visible.md" }] },
    });
  },
);

scanTest(
  "a non-recursive inventory treats glob characters in the directory name literally",
  async ({ temporaryRepositoryPath: rootPath, scan }) => {
    await mkdir(join(rootPath, "docs/[abc]/deep"), { recursive: true });
    await mkdir(join(rootPath, "docs/a"));
    await writeFile(join(rootPath, "waymark.yml"), configuration);
    await writeFile(join(rootPath, "docs/[abc]/guide.md"), document);
    await writeFile(join(rootPath, "docs/[abc]/deep/waymark.yml"), "");
    await writeFile(join(rootPath, "docs/a/waymark.yml"), "");
    expect(await scan(rootPath, "docs/[abc]", false)).toMatchObject({
      reads: ["docs/[abc]"],
      result: { kind: "valid", documents: [{ path: "docs/[abc]/guide.md" }] },
    });
  },
);

scanTest(
  "Git and Waymark rules use the platform default for case sensitivity",
  async ({ temporaryRepositoryPath: rootPath, scan }) => {
    await mkdir(join(rootPath, "Saved/Logs"), { recursive: true });
    await mkdir(join(rootPath, "Build"));
    await writeFile(
      join(rootPath, "waymark.yml"),
      configuration + "ignore: [build/]\n",
    );
    await writeFile(join(rootPath, ".gitignore"), "saved/*\n");
    await writeFile(join(rootPath, "Build/guide.md"), document);
    await writeFile(join(rootPath, "Saved/Logs/guide.md"), document);
    const ignoreCase =
      process.platform === "win32" || process.platform === "darwin";
    expect(await scan(rootPath)).toMatchObject({
      reads: ignoreCase ? ["", "Saved"] : ["", "Build", "Saved", "Saved/Logs"],
      result: {
        kind: "valid",
        documents: ignoreCase
          ? []
          : [{ path: "Build/guide.md" }, { path: "Saved/Logs/guide.md" }],
      },
    });
  },
);
