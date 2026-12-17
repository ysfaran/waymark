import { mkdir, readdir, writeFile } from "node:fs/promises";
import { join, relative, sep } from "node:path";

import { expect, vi } from "vitest";

import { integrationTest } from "../cli-test-fixture.js";
import { loadConfiguration } from "../configuration/index.js";
import { scanDocuments } from "./scan.js";

vi.mock(import("node:fs/promises"), { spy: true });

async function scan(rootPath: string, directory?: string) {
  const loaded = await loadConfiguration(rootPath);
  if (loaded.kind === "invalid") throw new Error("Invalid test configuration");
  vi.mocked(readdir).mockClear();
  const result = await scanDocuments({
    ...loaded,
    scope: directory
      ? { directoryPath: join(rootPath, directory), recursive: true }
      : undefined,
  });
  const reads = vi
    .mocked(readdir)
    .mock.calls.map(([path]) =>
      relative(loaded.rootPath, String(path)).split(sep).join("/"),
    );
  return { result, reads: reads.sort() };
}

const configuration = "kinds: {guide: Guides}\ntags: {}\n";
const document = "---\nkind: guide\ndescription: A guide\n---\n";

for (const pattern of ["Saved/*", "Saved/**", "Saved/"]) {
  integrationTest(
    `does not enter ignored children when Git excludes ${pattern}`,
    async ({ temporaryRepositoryPath: rootPath }) => {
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

integrationTest(
  "visits a re-included directory once and applies nested ignore rules before descending",
  async ({ temporaryRepositoryPath: rootPath }) => {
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

integrationTest(
  "scoped scans inherit Git rules above the configuration and honor nested negations",
  async ({ temporaryRepositoryPath }) => {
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

integrationTest(
  "a Waymark file glob leaves deeper documents visible and a subtree glob prunes them",
  async ({ temporaryRepositoryPath: rootPath }) => {
    await mkdir(join(rootPath, "Saved/Logs"), { recursive: true });
    await mkdir(join(rootPath, "Saved/Other"));
    await writeFile(
      join(rootPath, "waymark.yml"),
      configuration + 'ignore: ["Saved/*", "Saved/Other/**"]\n',
    );
    await writeFile(join(rootPath, "Saved/hidden.md"), document);
    await writeFile(join(rootPath, "Saved/Logs/visible.md"), document);

    expect(await scan(rootPath)).toMatchObject({
      reads: ["", "Saved", "Saved/Logs"],
      result: { kind: "valid", documents: [{ path: "Saved/Logs/visible.md" }] },
    });
  },
);
