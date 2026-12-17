import { lstatSync, readFileSync } from "node:fs";
import { dirname, join, relative, sep } from "node:path";

import ignore, { type Ignore } from "ignore";

import { pathExists } from "../filesystem.js";

export async function findGitRoot(rootPath: string): Promise<string> {
  let directory = rootPath;

  while (true) {
    if (await pathExists(join(directory, ".git"))) {
      return directory;
    }

    const parentDirectory = dirname(directory);

    if (parentDirectory === directory) {
      return rootPath;
    }

    directory = parentDirectory;
  }
}

export function createIgnoreMatcher(): Ignore {
  return ignore({
    ignorecase: process.platform === "win32" || process.platform === "darwin",
  });
}

// A nested negation can restore a directory excluded by an ancestor rule.
// Keep both rules in one matcher, relative to the same Git root.
function addLocalRules(
  parent: Ignore,
  directory: string,
  source: string,
): Ignore {
  if (!directory) return parent.add(source);
  const prefix = "/" + directory.replace(/[\\*?[\]]/g, "\\$&") + "/";
  const rules = createIgnoreMatcher().add(parent);
  for (const line of source.replace(/^\uFEFF/, "").split(/\r?\n/)) {
    if (!line || line.startsWith("#")) continue;
    const negated = line.startsWith("!");
    const pattern = negated ? line.slice(1) : line;
    const trimmed = pattern.trimEnd();
    if (!trimmed || trimmed === "/") continue;
    // A slash at the end alone restricts the match to directories at any depth.
    const anchored = trimmed.slice(0, -1).includes("/");
    const local = anchored ? pattern.replace(/^\//, "") : "**/" + pattern;
    rules.add((negated ? "!" : "") + prefix + local);
  }
  return rules;
}

export function createGitIgnore(gitRoot: string) {
  const cache = new Map<string, Ignore>();
  function rulesFor(directory: string): Ignore {
    const cached = cache.get(directory);
    if (cached) return cached;
    const parent =
      directory === gitRoot
        ? createIgnoreMatcher()
        : rulesFor(dirname(directory));
    const file = join(directory, ".gitignore");
    const rules = lstatSync(file, { throwIfNoEntry: false })?.isFile()
      ? addLocalRules(
          parent,
          relative(gitRoot, directory).split(sep).join("/"),
          readFileSync(file, "utf8"),
        )
      : parent;
    cache.set(directory, rules);
    return rules;
  }

  return (path: string, isDirectory: boolean) => {
    const name = relative(gitRoot, path).split(sep).join("/");
    return rulesFor(dirname(path)).ignores(isDirectory ? name + "/" : name);
  };
}
