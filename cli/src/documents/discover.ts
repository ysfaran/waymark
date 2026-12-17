import { basename, dirname, join, relative, sep } from "node:path";

import { walk } from "@secretlint/walker";
import picomatch from "picomatch";

import { allowedConfigFileNames } from "../configuration/index.js";
import { pathExists } from "../filesystem.js";

async function findGitRoot(rootPath: string): Promise<string> {
  for (let dir = rootPath; ; dir = dirname(dir)) {
    if (await pathExists(join(dir, ".git"))) return dir;
    if (dir === dirname(dir)) return rootPath;
  }
}

function escapeGitPattern(path: string): string {
  return path.replace(/[\\*?[\]]/g, "\\$&");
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
  const cwd = await findGitRoot(rootPath);
  const root = relative(cwd, rootPath);
  const target = join(root, scope?.relativeDirectoryPath ?? "");

  // Keep the walk rooted at Git so ancestor rules apply. Restrict each
  // level to the next directory on the way to the requested inventory.
  const scopeRules: string[] = [];
  let prefix = "/";
  if (target !== ".") {
    for (const part of target.split(sep)) {
      scopeRules.push(prefix + "*");
      prefix += escapeGitPattern(part) + "/";
      scopeRules.push("!" + prefix);
    }
  }
  if (scope?.recursive === false) scopeRules.push(prefix + "*/");

  const exclude = [".git/", "**/.agents/skills/", "**/.claude/skills/"];
  const filePatterns = ["**/CLAUDE.md", "**/AGENTS.md"];
  const base = root
    ? "/" + escapeGitPattern(root.split(sep).join("/")) + "/"
    : "/";
  for (const pattern of ignorePatterns) {
    // A Waymark glob like docs/* matches direct files, while docs/**
    // excludes the entire subtree.
    if (!pattern.endsWith("/**") && /[*?]/.test(basename(pattern))) {
      filePatterns.push(pattern);
    } else {
      exclude.push(base + pattern.replace(/^\.\//, "").replace(/\/\*\*$/, "/"));
    }
  }

  const paths = await walk({
    cwd,
    patterns: [
      "**/*.md",
      "**/*.mdx",
      "**/{" + allowedConfigFileNames.join(",") + "}",
    ],
    ignoreFiles: [".gitignore"],
    ignoreCase: process.platform === "win32" || process.platform === "darwin",
    followSymlinks: false,
    extraIgnorePatterns: exclude,
    extraIgnoreSources: [scopeRules],
  });
  const ignored = picomatch(filePatterns, { dot: true });
  return paths
    .map((path) => relative(rootPath, path).split(sep).join("/"))
    .filter((path) => !ignored(path));
}
