import { join, relative, resolve, sep } from "node:path";

import { fdir } from "fdir";

import { allowedConfigFileNames } from "../configuration/index.js";
import {
  createGitIgnore,
  createIgnoreMatcher,
  findGitRoot,
  gitMatchText,
} from "./git-ignore.js";

function isCandidate(path: string): boolean {
  return (
    path.endsWith(".md") ||
    path.endsWith(".mdx") ||
    allowedConfigFileNames.some((name) => path.endsWith(sep + name))
  );
}

export async function discoverPaths({
  rootPath,
  scope,
  ignorePatterns,
}: {
  rootPath: string;
  scope: { relativeDirectoryPath: string; recursive: boolean } | undefined;
  ignorePatterns: string[];
}): Promise<string[]> {
  const target = join(rootPath, scope?.relativeDirectoryPath ?? "");

  // fdir treats backslashes in its starting path as directory separators on POSIX.
  if (sep === "/" && target.includes("\\")) {
    throw new Error(
      `Cannot scan a POSIX path containing a backslash: ${target}`,
    );
  }

  const gitRoot = await findGitRoot(rootPath);
  const gitIgnored = createGitIgnore(gitRoot);
  const projectPath = (path: string) =>
    relative(rootPath, path).split(sep).join("/");

  // Built-ins come last so a configured negation cannot override them.
  const waymarkIgnored = createIgnoreMatcher()
    .add(ignorePatterns.map(gitMatchText))
    .add([
      ".git/",
      "**/.agents/skills/",
      "**/.claude/skills/",
      "CLAUDE.md",
      "AGENTS.md",
    ]);

  function excluded(path: string, directory: boolean) {
    if (gitIgnored(path, directory)) return true;
    const name = projectPath(path);
    // Waymark rules only apply below the configuration root.
    if (!name || name === ".." || name.startsWith("../")) return false;
    return waymarkIgnored.ignores(gitMatchText(directory ? name + "/" : name));
  }

  // Check each ancestor without listing siblings or entering an excluded scope.
  let current = gitRoot;
  for (const part of relative(gitRoot, target).split(sep)) {
    if (!part) break;
    current = join(current, part);
    if (excluded(current, true)) return [];
  }

  // fdir runs filters inside filesystem callbacks. Propagate ignore-file
  // errors through the scan promise instead of throwing from a callback.
  let readError: unknown;
  function skip(path: string, directory: boolean) {
    if (readError) return true;
    try {
      return excluded(path, directory);
    } catch (error) {
      readError = error;
      return true;
    }
  }

  const paths = await new fdir({ excludeSymlinks: true, suppressErrors: false })
    .withBasePath()
    .exclude(
      (name, path) =>
        scope?.recursive === false ||
        name === ".git" ||
        skip(resolve(path), true),
    )
    .filter((path) => isCandidate(path) && !skip(path, false))
    .crawl(target)
    .withPromise();
  if (readError) throw readError;
  return paths.map(projectPath);
}
