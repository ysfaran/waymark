import { readdir, symlink, writeFile } from "node:fs/promises";
import { join } from "node:path";

import { expect } from "vitest";

import packageJson from "../package.json" with { type: "json" };
import { integrationTest, runWaymark } from "./cli-test-fixture.js";
import { isErrorWithCode } from "./filesystem.js";

integrationTest(
  "status and recursive ls exclude file symlinks",
  async ({ temporaryRepositoryPath: root, skip }) => {
    await writeFile(
      join(root, "waymark.yml"),
      "kinds: {guide: Guides}\ntags: {}\n",
    );
    const guide = join(root, "guide.md");
    await writeFile(guide, "---\nkind: guide\ndescription: A guide\n---\n");
    try {
      await symlink(guide, join(root, "linked-guide.md"), "file");
    } catch (error) {
      if (process.platform === "win32" && isErrorWithCode(error, "EPERM")) {
        skip("Windows denied permission to create a file symlink");
      }
      throw error;
    }

    const status = runWaymark({
      arguments: ["status"],
      workingDirectoryPath: root,
    });
    expect(status.status).toBe(0);
    expect(status.stdout).toContain("Waymark Documents: 1\n");
    expect(status.stderr).toBe("");

    const inventory = runWaymark({
      arguments: ["ls", "-R"],
      workingDirectoryPath: root,
    });
    expect(inventory.status).toBe(0);
    expect(inventory.stdout).toBe("guide.md\n");
    expect(inventory.stderr).toBe("");
  },
);

integrationTest(
  "--help reports CLI information without repository work",
  async ({ temporaryRepositoryPath }) => {
    const result = runWaymark({
      arguments: ["--help"],
      workingDirectoryPath: temporaryRepositoryPath,
    });

    expect(result.status).toBe(0);
    expect(result.stdout).toBe(
      "Usage: waymark [options] [command]\n" +
        "\n" +
        "Discover repository documentation deterministically\n" +
        "\n" +
        "Options:\n" +
        "  -V, --version              output the version number\n" +
        "  -h, --help                 display help for command\n" +
        "\n" +
        "Commands:\n" +
        "  init                       Create a starter Waymark configuration\n" +
        "  status                     Validate and summarize the Waymark repository\n" +
        "  discover [options]         Guide agents to relevant Waymark Documents\n" +
        "  show [category] [options]  List declared scopes, kinds, and tags\n" +
        "  find [options]             Discover Waymark Documents\n" +
        "  ls [options] [directory]   Inventory document registration in a directory\n" +
        "  help [command]             display help for command\n",
    );
    expect(result.stderr).toBe("");
    await expect(readdir(temporaryRepositoryPath)).resolves.toEqual([]);
  },
);

integrationTest(
  "--version reports CLI information without repository work",
  async ({ temporaryRepositoryPath }) => {
    const result = runWaymark({
      arguments: ["--version"],
      workingDirectoryPath: temporaryRepositoryPath,
    });

    expect(result.status).toBe(0);
    expect(result.stdout).toBe(`${packageJson.version}\n`);
    expect(result.stderr).toBe("");
    await expect(readdir(temporaryRepositoryPath)).resolves.toEqual([]);
  },
);
