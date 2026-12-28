import { lstatSync, readFileSync } from "node:fs";
import { dirname, join, relative, sep } from "node:path";

import ignore, { type Ignore } from "ignore";

import { pathExists } from "../../utils/filesystem.js";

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

export function createIgnoreMatcher(patterns: string[] = []): Ignore {
  return ignore({
    ignorecase: process.platform === "win32" || process.platform === "darwin",
  }).add(patterns.flatMap(expandPrefixedGlobstar).map(gitMatchText));
}

// Git removes the literal prefix before matching. The ignore library only
// recognizes ** as a whole segment, so a**/b needs both /ab and /a*/**/b.
function expandPrefixedGlobstar(line: string): string[] {
  if (line.startsWith("#")) return [line];
  const negation = line.startsWith("!") ? "!" : "";
  const pattern = line.slice(negation.length);
  const match = /^([^*?\\[]+)(?:\*{2,}\/)+(.+)$/.exec(pattern);
  if (!match) return [line];

  const [, prefix, suffix] = match;
  if (prefix.endsWith("/") || !suffix.trimEnd()) return [line];
  const anchor = negation + (prefix.startsWith("/") ? prefix : "/" + prefix);
  return [anchor + suffix, anchor + "*/**/" + suffix];
}

// Git matches one byte per '?'. Give each non-ASCII UTF-8 byte a private-use
// character so the matcher cannot treat it as syntax or fold its case.
export function gitMatchText(text: string): string {
  return text.replace(/\P{ASCII}+/gu, (part) => {
    let encoded = "";

    for (const byte of Buffer.from(part)) {
      encoded += String.fromCharCode(0xe000 + byte);
    }

    return encoded;
  });
}

// A nested negation can restore a directory excluded by an ancestor rule.
// Keep both rules in one matcher, relative to the same Git root.
function addDirectoryIgnoreRules({
  parent,
  directory,
  source,
}: {
  parent: Ignore;
  directory: string;
  source: string;
}): Ignore {
  const patterns = source
    .replace(/^\uFEFF/, "")
    .split(/\r?\n/)
    .flatMap(expandPrefixedGlobstar);
  if (!directory) return parent.add(patterns.map(gitMatchText));

  const prefix = "/" + directory.replace(/[\\*?[\]]/g, "\\$&") + "/";
  const rules = createIgnoreMatcher().add(parent);

  for (const line of patterns) {
    if (!line || line.startsWith("#")) continue;

    const negated = line.startsWith("!");
    const pattern = negated ? line.slice(1) : line;

    const trimmed = pattern.trimEnd();
    if (!trimmed || trimmed === "/") continue;

    // A slash at the end alone restricts the match to directories at any depth.
    const anchored = trimmed.slice(0, -1).includes("/");
    const local = anchored ? pattern.replace(/^\//, "") : "**/" + pattern;

    rules.add([gitMatchText((negated ? "!" : "") + prefix + local)]);
  }

  return rules;
}

export function createGitIgnore(
  gitRoot: string,
): (path: string, isDirectory: boolean) => boolean {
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
      ? addDirectoryIgnoreRules({
          parent,
          directory: relative(gitRoot, directory).split(sep).join("/"),
          source: readFileSync(file, "utf8"),
        })
      : parent;

    cache.set(directory, rules);
    return rules;
  }

  return (path: string, isDirectory: boolean) => {
    const name = gitMatchText(relative(gitRoot, path).split(sep).join("/"));
    return rulesFor(dirname(path)).ignores(isDirectory ? name + "/" : name);
  };
}
