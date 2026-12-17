---
kind: research
description: Evaluates Markdown discovery and gitignore libraries against Waymark requirements
tags: [waymark-documents]
---

# Markdown file discovery and ignore libraries

## Research question

Can a Node.js API or npm package find Markdown, MDX, and nested configurations
while honoring scoped ignore rules and avoiding reads of excluded directories?

## Status

Complete.

## Last updated

2026-12-17.

## Requirements that affect the choice

The scanner must:

- return `.md` and `.mdx` files beneath the configuration root;
- always exclude `.git`;
- apply `.gitignore` files using their directory-relative precedence and
  negation rules;
- add configuration-root-relative ignore globs without negation;
- not follow symbolic links;
- return deterministic repository-relative paths; and
- reject nested `waymark.yaml` and `waymark.yml` files within the effective,
  non-ignored scan scope.

Ignored directories are outside Waymark's effective repository scope. Waymark
does not need to enter them to find either documents or nested configurations.

## Findings

### Node.js 24 has globbing, but not `.gitignore` support

`node:fs/promises.glob()` is stable in Node 24. It accepts multiple inclusion
patterns, an `exclude` filter or exclusion patterns, and defaults to not
following directory symlinks. It returns an async iterator, so it is sufficient
for basic Markdown/MDX discovery and Waymark's additive configured ignore
patterns.
It does not read or interpret `.gitignore` files.

Consequently, using Node's glob alone would still require Waymark to discover
nested `.gitignore` files and apply their scoped precedence and re-inclusion
rules itself. Git defines those rules as coming from the path's directory and
each parent directory, with lower-level files overriding higher-level files and
the last matching pattern deciding within a level. Node's generic exclusion
globs are not a substitute for that behavior.

Sources:

- [Node.js 24 `fsPromises.glob()`](https://nodejs.org/download/release/latest-v24.x/docs/api/fs.html#fspromisesglobpattern-options)
- [Git `gitignore` precedence and pattern rules](https://git-scm.com/docs/gitignore)

### `fast-glob` and `tinyglobby` do not own `.gitignore` semantics

Both packages can efficiently select files, accept additional ignore globs, and
disable symlink traversal. Those `ignore` options are glob filters, however;
neither package discovers and applies nested `.gitignore` files as Git does.
`tinyglobby` explicitly documents that it does not implement Globby's
`gitignore` option.

Sources:

- [`fast-glob` options](https://github.com/mrmlnc/fast-glob#options-3)
- [`tinyglobby` options](https://superchupu.dev/tinyglobby/documentation)
- [`tinyglobby` migration guide](https://superchupu.dev/tinyglobby/migration)

### Git distinguishes a directory from its contents

Under [Git's pattern rules](https://git-scm.com/docs/gitignore#_pattern_format),
`Saved/` excludes the directory itself. A rule inside it cannot rescue a child.
`Saved/*` leaves `Saved` visible. A walker can read `Saved/.gitignore`, apply
the rules to each child, and skip `Saved/Logs` before listing it. A later
`!Saved/Keep/` can still make `Saved/Keep` visible. This distinction matters for
both documents and nested Waymark configurations in [issue #31](https://github.com/ysfaran/waymark/issues/31).

### How other projects decide where to descend

- **Playwright 1.56.1** starts at `testDir` with no inherited rules. When
  [`respectGitIgnore`](https://playwright.dev/docs/api/class-testproject#test-project-respect-git-ignore)
  is enabled, its [recursive collector](https://github.com/microsoft/playwright/blob/v1.56.1/packages/playwright/src/runner/projectUtils.ts#L174-L249)
  adds local Minimatch rules before visiting children. A partial match on a
  negation can trigger `ignored-but-recurse`, which allows descent even through
  an excluded parent. This differs from Git's rule above.
- **ripgrep 15.1.0** delegates to its Rust `ignore` crate. By default it
  [considers parent files](https://github.com/BurntSushi/ripgrep/blob/15.1.0/crates/ignore/src/walk.rs#L806-L876)
  and [stops matching ancestor Git rules at the nearest repository](https://github.com/BurntSushi/ripgrep/blob/15.1.0/crates/ignore/src/dir.rs#L442-L530).
  Its [parallel walker](https://github.com/BurntSushi/ripgrep/blob/15.1.0/crates/ignore/src/walk.rs#L1767-L1801)
  checks each entry before queuing work, so an excluded child directory never
  gets scheduled for enumeration.
- **Prettier 3.6.2** defaults to [`./.gitignore` and `./.prettierignore`](https://prettier.io/docs/cli#--ignore-path)
  in the working directory. It [expands patterns with fast-glob](https://github.com/prettier/prettier/blob/3.6.2/src/cli/expand-patterns.js#L50-L120)
  and [checks each returned filename](https://github.com/prettier/prettier/blob/3.6.2/src/cli/format.js#L272-L324).
  Those ignore files therefore provide neither nested discovery nor early
  directory pruning.

### Globby 16.2.2 separates ignore discovery from file traversal

Globby [collects ignore files](https://github.com/sindresorhus/globby/blob/v16.2.2/ignore.js#L912-L936)
before it [runs fast-glob and filters results](https://github.com/sindresorhus/globby/blob/v16.2.2/index.js#L637-L649).
The options change where it looks for rules.

- [`gitignore: true`](https://github.com/sindresorhus/globby/blob/v16.2.2/readme.md#gitignore)
  searches recursively from `cwd` and includes applicable parents up to a
  detected Git root, potentially above the Waymark configuration.
- [`ignoreFiles: '**/.gitignore'`](https://github.com/sindresorhus/globby/blob/v16.2.2/index.js#L258-L276)
  searches from `cwd` downward without adding parents. Both recursive modes
  [skip some directories](https://github.com/sindresorhus/globby/blob/v16.2.2/ignore.js#L22-L33)
  such as `coverage` when [looking for ignore files](https://github.com/sindresorhus/globby/blob/v16.2.2/ignore.js#L284-L307).
- `ignoreFiles: '.gitignore'` alone selects only the file in `cwd`. Adding
  `gitignore: true` [adds the recursive search back](https://github.com/sindresorhus/globby/blob/v16.2.2/index.js#L177-L186).

For `Saved/*`, Globby [withholds the pattern during ignore discovery](https://github.com/sindresorhus/globby/blob/v16.2.2/utilities.js#L447-L480)
because `*` could match `.gitignore`. During file discovery, even when Globby
passes `Saved/*` through, [fast-glob's directory filter](https://github.com/mrmlnc/fast-glob/blob/3.3.3/src/providers/filters/deep.ts#L19-L41)
[requires a literal final component or trailing `/**`](https://github.com/mrmlnc/fast-glob/blob/3.3.3/src/utils/pattern.ts#L146-L150).
Root-only mode removes the recursive ignore search but still enters
`Saved/Logs` during file discovery. No option applies each directory's Git
rules incrementally before descent. An explicit `ignore: ['Saved/**']` skips
the entire tree, including any re-included `Saved/Keep` documents.

### Walkers that load nested rules during discovery

[Knip's Globster](https://github.com/webpro-nl/knip/tree/main/packages/globster)
uses a Git-aware glob walker. Version 1.0.1 skipped the ignored children and
supported re-inclusion. Its Git matcher treated `saved/*` and `Saved/*`
differently on Windows, even with Git configured for case-insensitive paths.
Its `caseSensitiveMatch` option controls globs. The [Git matcher](https://github.com/webpro-nl/knip/blob/main/packages/globster/src/gitignore.ts)
has separate matching logic.

[Secretlint's walker](https://github.com/secretlint/secretlint/tree/master/packages/%40secretlint/walker)
reads the local rules before it opens child directories. Version 14.1.0
offers `ignoreCase`, independent rule sources, and a switch to skip symlinks.
It performs synchronous filesystem reads and tolerates missing or inaccessible
entries. This can leave inaccessible paths out of the results.

### Windows benchmark for issue #31

On Windows with Node 24.24.0, a temporary Git repository held 20 Markdown
documents in separate directories below `docs`. The large cases added 100
groups below `Saved`, each with four three-level branches and one MDX file.
That adds 1,300 directories below `Saved`. Each case used three warm-ups and
11 timed in-process `scanDocuments` calls per implementation in rotating
order. Configuration loading and process startup were outside the timer.
A separate warm-up trace counted callback, synchronous and promise directory
reads. The checks compared the expected document or diagnostic paths and
the full result against the initial PR implementation at `82182d1`.

Each cell gives median milliseconds / total directory reads. A dash means
the results were wrong.

| Case                                     | Globby 16.2.2 | Root-only Globby | Secretlint 14.1.0 |
| ---------------------------------------- | ------------: | ---------------: | ----------------: |
| Small tree                               |    11.21 / 44 |       10.29 / 22 |        12.44 / 22 |
| `Saved/*`                                |  45.86 / 2646 |     29.11 / 1323 |         9.42 / 23 |
| `Saved/**`                               |  26.24 / 1345 |        9.42 / 22 |         8.65 / 23 |
| `Saved/`                                 |    13.88 / 44 |        9.29 / 22 |         9.12 / 22 |
| Root rule restores one group             |  46.13 / 2646 |     27.93 / 1323 |         9.66 / 36 |
| Nested rule restores one group           |  47.75 / 2646 |                — |         9.95 / 36 |
| Only nested rules exclude groups         |  30.30 / 1446 |                — |         9.40 / 23 |
| Visible nested configuration             |  45.27 / 2646 |     27.23 / 1323 |         9.68 / 36 |
| Recursive inventory of one ignored group |  18.25 / 1336 |        1.95 / 13 |          0.91 / 2 |
| All groups visible                       |  81.75 / 2646 |     63.12 / 1323 |     117.42 / 1323 |
| `saved/*` with Git case folding          |  44.40 / 2646 |     27.00 / 1323 |         8.52 / 23 |

With `Saved/*`, Globby 17.0.0 took 47.47 ms and made 2,646 reads.
Globby 16.2.2 with a hard `Saved/**` exclusion took 10.57 ms and made 44
reads, but hid re-included files and a visible nested configuration. Globster
took 8.44 ms and the custom walker took 8.43 ms, both with 23 reads.
Only the root, `docs`, its 20 children and `Saved` need listing in this case.

## Recommendation

Delegate traversal and Git rule precedence to `@secretlint/walker`. Keep
Waymark's scope and configuration exclusions independent of Git negations.
Use a file filter for patterns such as `docs/*` so they keep their existing
Waymark meaning. Case folding follows the usual Windows and macOS defaults.
An explicit Git `core.ignoreCase` override is not read. Recheck the fully
visible case before adopting this approach for workloads dominated by large
trees with few ignored directories.
