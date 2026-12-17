import { lstat, readdir, readFile } from "node:fs/promises";
import { basename, dirname, join, relative, sep } from "node:path";

import ignore, { type Ignore } from "ignore";
import picomatch from "picomatch";

import { allowedConfigFileNames } from "../configuration/index.js";
import { isErrorWithCode, pathExists } from "../filesystem.js";

type PendingDirectory = { directory: string; parentRules: Ignore };

// Bound concurrent directory and ignore-file reads even in very wide trees.
const directoryBatchSize = 32;

export async function discoverPaths({
  rootPath,
  scope,
  ignorePatterns,
}: {
  rootPath: string;
  scope: { relativeDirectoryPath: string; recursive: boolean } | undefined;
  ignorePatterns: string[];
}): Promise<string[]> {
  const patterns = [
    "**/.git",
    "**/.agents/skills/**",
    "**/.claude/skills/**",
    "**/CLAUDE.md",
    "**/AGENTS.md",
    ...ignorePatterns,
  ];
  const options = { dot: true, nobrace: true, noext: true };
  const ignoreFile = picomatch(patterns, options);
  // A wildcard basename such as docs/* excludes matching files, but only
  // a directory name or a trailing /** excludes the whole subtree.
  const ignoreDirectory = picomatch(
    patterns.filter(
      (pattern) => pattern.endsWith("/**") || !/[*?]/.test(basename(pattern)),
    ),
    options,
  );
  const gitRoot = await findGitRoot(rootPath);
  const rootPrefix = directoryPrefix(relative(gitRoot, rootPath));
  const target = directoryPrefix(scope?.relativeDirectoryPath ?? "");
  const paths: string[] = [];

  // A scoped inventory needs the rules on the way to its starting directory,
  // but does not need to list the ancestors or any sibling directories.
  let inherited = ignore();
  let prefix = "";
  for (const part of (rootPrefix + target).split("/")) {
    if (!part) break;
    try {
      if ((await lstat(join(gitRoot, prefix, ".gitignore"))).isFile()) {
        inherited = await addGitIgnore(gitRoot, prefix, inherited);
      }
    } catch (error) {
      if (!isErrorWithCode(error, "ENOENT")) throw error;
    }
    prefix += part + "/";
    if (inherited.ignores(prefix)) return [];
    const directory = prefix.slice(rootPrefix.length);
    if (directory && excludedDirectory(directory)) return [];
  }

  function excludedDirectory(directory: string): boolean {
    return (
      ignoreDirectory(directory) || ignoreDirectory(directory.slice(0, -1))
    );
  }

  const pending: PendingDirectory[] = [
    { directory: target, parentRules: inherited },
  ];

  async function visit({
    directory,
    parentRules,
  }: PendingDirectory): Promise<void> {
    const entries = await readdir(join(rootPath, directory), {
      withFileTypes: true,
    });
    const rules = entries.some(
      (entry) => entry.isFile() && entry.name === ".gitignore",
    )
      ? await addGitIgnore(gitRoot, rootPrefix + directory, parentRules)
      : parentRules;
    for (const entry of entries) {
      const path = directory + entry.name;
      if (entry.isDirectory()) {
        const child = path + "/";
        if (
          scope?.recursive === false ||
          excludedDirectory(child) ||
          rules.ignores(rootPrefix + child)
        ) {
          continue;
        }
        pending.push({ directory: child, parentRules: rules });
      } else if (
        entry.isFile() &&
        isCandidate(entry.name) &&
        !ignoreFile(path) &&
        !rules.ignores(rootPrefix + path)
      ) {
        paths.push(path);
      }
    }
  }

  while (pending.length > 0) {
    await Promise.all(pending.splice(-directoryBatchSize).map(visit));
  }
  return paths;
}

function directoryPrefix(path: string): string {
  return path ? path.split(sep).join("/") + "/" : "";
}

function isCandidate(name: string): boolean {
  return (
    name.endsWith(".md") ||
    name.endsWith(".mdx") ||
    allowedConfigFileNames.some((fileName) => name === fileName)
  );
}

async function findGitRoot(rootPath: string): Promise<string> {
  for (let path = rootPath; ; path = dirname(path)) {
    if (await pathExists(join(path, ".git"))) return path;
    if (dirname(path) === path) return rootPath;
  }
}

async function addGitIgnore(
  gitRoot: string,
  directory: string,
  inherited: Ignore,
): Promise<Ignore> {
  const source = await readFile(join(gitRoot, directory, ".gitignore"), "utf8");
  if (!directory) return ignore().add(source);

  // Keep the rules in a single matcher so a nested negation can undo a
  // parent exclusion before the matcher checks the path's ancestors.
  const base = "/" + directory.replace(/[\\*?[\]]/g, "\\$&");
  const rules = ignore().add(inherited);
  for (const line of source.replace(/^\uFEFF/, "").split(/\r?\n/)) {
    if (!line || line.startsWith("#")) continue;
    const negative = line.startsWith("!");
    const pattern = negative ? line.slice(1) : line;
    const trimmed = pattern.trimEnd();
    if (!trimmed || trimmed === "/") continue;
    const anchored = trimmed.slice(0, -1).includes("/");
    const relativePattern = anchored
      ? pattern.replace(/^\//, "")
      : "**/" + pattern;
    rules.add((negative ? "!" : "") + base + relativePattern);
  }
  return rules;
}
