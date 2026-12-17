import { writeFile } from "node:fs/promises";
import { join } from "node:path";

import { expect } from "vitest";

import { integrationTest, runWaymark } from "../cli-test-fixture.js";

integrationTest(
  "show lists declared scopes, kinds, and tags with descriptions and usage counts",
  async ({ temporaryRepositoryPath: repositoryPath }) => {
    await writeVocabularyFixture(repositoryPath);

    const result = runWaymark({
      arguments: ["show"],
      workingDirectoryPath: repositoryPath,
    });

    expect(result.status).toBe(0);
    expect(result.stdout).toBe(
      "Scopes:\n" +
        "  backend — Backend services (2 documents)\n" +
        "  frontend — Frontend applications (0 documents)\n" +
        "  search-service — Search service (2 documents)\n" +
        "Kinds:\n" +
        "  adr — Architecture decisions (1 document)\n" +
        "  guide — Guides (3 documents)\n" +
        "  research — Research (0 documents)\n" +
        "Tags:\n" +
        "  architecture — Architecture (2 documents)\n" +
        "  typescript — TypeScript (2 documents)\n" +
        "  unused — Unused (0 documents)\n",
    );
    expect(result.stderr).toBe("");
  },
);

integrationTest(
  "show narrows categories and kind or tag usage to documents in selected scopes",
  async ({ temporaryRepositoryPath: repositoryPath }) => {
    await writeVocabularyFixture(repositoryPath);

    const kindsResult = runWaymark({
      arguments: ["show", "kinds", "--scopes", "backend"],
      workingDirectoryPath: repositoryPath,
    });
    const tagsResult = runWaymark({
      arguments: ["show", "tags", "--scopes", "backend,search-service"],
      workingDirectoryPath: repositoryPath,
    });
    const scopesResult = runWaymark({
      arguments: ["show", "scopes"],
      workingDirectoryPath: repositoryPath,
    });

    expect(kindsResult.status).toBe(0);
    expect(kindsResult.stdout).toBe(
      "Kinds:\n" +
        "  adr — Architecture decisions (1 document)\n" +
        "  guide — Guides (1 document)\n",
    );
    expect(kindsResult.stderr).toBe("");
    expect(tagsResult.status).toBe(0);
    expect(tagsResult.stdout).toBe(
      "Tags:\n" +
        "  architecture — Architecture (2 documents)\n" +
        "  typescript — TypeScript (2 documents)\n",
    );
    expect(tagsResult.stderr).toBe("");
    expect(scopesResult.status).toBe(0);
    expect(scopesResult.stdout).toBe(
      "Scopes:\n" +
        "  backend — Backend services (2 documents)\n" +
        "  frontend — Frontend applications (0 documents)\n" +
        "  search-service — Search service (2 documents)\n",
    );
    expect(scopesResult.stderr).toBe("");
  },
);

integrationTest(
  "show accepts scope lists with or without a category",
  async ({ temporaryRepositoryPath: repositoryPath }) => {
    await writeVocabularyFixture(repositoryPath);
    for (const args of [
      ["tags", "--scopes", "backend", "search-service"],
      ["tags", "--scopes", "backend", "--scopes", "search-service"],
      ["tags", "--scopes", "backend,search-service"],
    ]) {
      const result = runWaymark({
        arguments: ["show", ...args],
        workingDirectoryPath: repositoryPath,
      });
      expect(result.status).toBe(0);
      expect(result.stdout).toBe(
        "Tags:\n" +
          "  architecture — Architecture (2 documents)\n" +
          "  typescript — TypeScript (2 documents)\n",
      );
      expect(result.stderr).toBe("");
    }

    const result = runWaymark({
      arguments: ["show", "--scopes", "backend", "search-service"],
      workingDirectoryPath: repositoryPath,
    });
    expect(result.status).toBe(0);
    expect(result.stdout).toContain("Scopes:\n");
    expect(result.stdout).toContain("Kinds:\n");
    expect(result.stdout).toContain("Tags:\n");
    expect(result.stdout).toContain("typescript — TypeScript (2 documents)");
    expect(result.stderr).toBe("");
  },
);

integrationTest(
  "show treats category names after --scopes as scope identifiers",
  async ({ temporaryRepositoryPath: repositoryPath }) => {
    await writeFile(
      join(repositoryPath, "waymark.yaml"),
      "scopes:\n  backend: Backend\n  tags: Tags service\n" +
        "kinds:\n  guide: Guides\ntags:\n  review: Review\n",
      "utf8",
    );
    await writeFile(
      join(repositoryPath, "guide.md"),
      "---\nkind: guide\ndescription: Guide\nscopes: [tags]\ntags: [review]\n---\n",
      "utf8",
    );

    const allCategories = runWaymark({
      arguments: ["show", "--scopes", "backend", "tags"],
      workingDirectoryPath: repositoryPath,
    });
    expect(allCategories.status).toBe(0);
    expect(allCategories.stdout).toContain("Scopes:\n");
    expect(allCategories.stdout).toContain(
      "Kinds:\n  guide — Guides (1 document)\n",
    );
    expect(allCategories.stdout).toContain(
      "Tags:\n  review — Review (1 document)\n",
    );
    expect(allCategories.stderr).toBe("");

    const categoryFirst = runWaymark({
      arguments: ["show", "tags", "--scopes", "backend", "tags"],
      workingDirectoryPath: repositoryPath,
    });
    expect(categoryFirst.status).toBe(0);
    expect(categoryFirst.stdout).toBe(
      "Tags:\n  review — Review (1 document)\n",
    );
    expect(categoryFirst.stderr).toBe("");
  },
);

integrationTest(
  "show rejects undeclared and duplicate scope selections",
  async ({ temporaryRepositoryPath: repositoryPath }) => {
    await writeVocabularyFixture(repositoryPath);

    const undeclaredResult = runWaymark({
      arguments: ["show", "--scopes", "backend", "tags"],
      workingDirectoryPath: repositoryPath,
    });
    const duplicateResult = runWaymark({
      arguments: ["show", "tags", "--scopes", "backend", "--scopes", "backend"],
      workingDirectoryPath: repositoryPath,
    });

    expect(undeclaredResult.status).toBe(1);
    expect(undeclaredResult.stderr).toBe(
      'error: --scopes contains undeclared scope "tags".\n',
    );
    expect(duplicateResult.status).toBe(1);
    expect(duplicateResult.stderr).toBe(
      'error: --scopes contains duplicate identifier "backend".\n',
    );
  },
);

async function writeVocabularyFixture(repositoryPath: string): Promise<void> {
  await writeFile(
    join(repositoryPath, "waymark.yaml"),
    "scopes:\n" +
      "  backend: Backend services\n" +
      "  frontend: Frontend applications\n" +
      "  search-service: Search service\n" +
      "kinds:\n" +
      "  adr: Architecture decisions\n" +
      "  guide: Guides\n" +
      "  research: Research\n" +
      "tags:\n" +
      "  architecture: Architecture\n" +
      "  typescript: TypeScript\n" +
      "  unused: Unused\n",
    "utf8",
  );

  const documents = [
    ["backend-adr.md", "adr", "[backend]", "[architecture]"],
    ["search-guide.md", "guide", "[search-service]", "[typescript]"],
    [
      "shared-guide.md",
      "guide",
      "[backend, search-service]",
      "[architecture, typescript]",
    ],
    ["unscoped-guide.md", "guide", "[]", "[]"],
  ] as const;
  for (const [path, kind, scopes, tags] of documents) {
    await writeFile(
      join(repositoryPath, path),
      `---\nkind: ${kind}\ndescription: ${path}\nscopes: ${scopes}\ntags: ${tags}\n---\n`,
      "utf8",
    );
  }
}
