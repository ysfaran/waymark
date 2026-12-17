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
- apply ordered Git patterns relative to the Waymark configuration, with
  exceptions independent of `.gitignore`;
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
for basic Markdown/MDX discovery. It does not interpret `.gitignore` files or
support negation in exclusion patterns.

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

### Standalone JavaScript walkers

- **`ignore-walk` 9.0.1**, used by [npm-packlist](https://github.com/npm/npm-packlist/blob/v11.3.2/lib/index.js#L1-L86),
  [checks parent rules before local rules](https://github.com/npm/ignore-walk/blob/v9.0.1/lib/index.js#L212-L265)
  with `ignoreFiles: ['.gitignore']`. Plain `Saved/*` prunes `Saved/Logs`.
  But `Saved/` followed by `!Saved/Keep.md` permits descent through the
  excluded parent via a partial negation match, contrary to Git. It
  [folds case on every platform](https://github.com/npm/ignore-walk/blob/v9.0.1/lib/index.js#L97-L116)
  and [returns symlinks as files](https://github.com/npm/ignore-walk/blob/v9.0.1/lib/index.js#L158-L195)
  even with `follow: false`.
- **`fdir` 6.5.0**, used by [tinyglobby](https://github.com/SuperchupuDev/tinyglobby/blob/0.2.17/src/crawler.ts#L45-L77),
  [calls `exclude` before descent](https://github.com/thecodrr/fdir/blob/v6.5.0/src/api/walker.ts#L108-L125).
  Set `excludeSymlinks: true` to omit links. The caller supplies nested
  rules and case handling to prune `Saved/Logs`.
- **`glob` 15.0.5**, used by [rimraf](https://github.com/isaacs/rimraf/blob/v6.1.5/src/index.ts#L1-L47),
  [defaults to case-insensitive matching on Windows](https://github.com/isaacs/node-glob/blob/v15.0.5/src/glob.ts#L153-L163).
  Its [built-in pruning](https://github.com/isaacs/node-glob/blob/v15.0.5/src/ignore.ts#L141-L154)
  requires a final `**`, so `Saved/*` alone still lists `Saved/Logs`. The
  caller must supply nested rules through [`ignored` and `childrenIgnored`](https://github.com/isaacs/node-glob/blob/v15.0.5/src/glob.ts#L89-L117).
  A leading `**` skips symlink traversal by default. A later `**` can follow one link.
- **`gitignore-filter` 0.1.1** can [filter directory entries for `fdir`](https://github.com/BlairCurrey/gitignore-filter/blob/v0.1.1/src/index.ts#L268-L327)
  after loading rules from root to leaf, pruning `Saved/Logs` before descent.
  It [honors `core.ignoreCase`](https://github.com/BlairCurrey/gitignore-filter/blob/v0.1.1/src/index.ts#L164-L211)
  but can inherit rules above the Waymark root and reads symlinked ignore
  files. npm recorded [26 downloads](https://api.npmjs.org/downloads/point/2026-12-09:2026-12-15/gitignore-filter)
  during December 9–15, 2026.

### Standalone alternatives checked against Git

On Windows with Node 24.18.0, 24 small directory trees exercised nested
negations, excluded parents, anchored rules, case folding, hidden files,
literal braces and brackets, and unrelated ignore sources. The reference
was [`git ls-files --others --exclude-per-directory=.gitignore`](https://git-scm.com/docs/git-ls-files)
with explicit `core.ignoreCase`. This isolates repository `.gitignore` rules.
For the two tests outside a repository, Git supplied the reference paths
before the temporary repository metadata was moved aside.

These are local path comparisons for Markdown, MDX and Waymark configuration
files. They do not measure speed or cover every Waymark option. JavaScript
directory reads were traced separately. The trace confirmed all five
JavaScript variants skipped `Saved/Logs` under `Saved/*`. The unmodified
`ignore-walk` also listed `.git`, which was filtered from the comparison.

| Implementation                                                                             | Matches | Observations                                                                                               |
| ------------------------------------------------------------------------------------------ | ------: | ---------------------------------------------------------------------------------------------------------- |
| `fdir` + `ignore` 7.0.18                                                                   |   24/24 | Waymark must load, cache and rebase nested rules.                                                          |
| `fdir` + `gitignore-filter` 0.1.1                                                          |   24/24 | Used `gitignore: false`, `ignoreFiles: ['.gitignore']`, `globalGitignore: false` and explicit casing.      |
| `@secretlint/walker` 14.1.0                                                                |   24/24 | Current PR library with explicit casing.                                                                   |
| [ripgrep](https://github.com/microsoft/vscode-ripgrep) 15.0.0 via `@vscode/ripgrep` 1.18.0 |   23/24 | Expanded braces in a Git rule.                                                                             |
| `ignore-walk` 9.0.1                                                                        |   21/24 | Excluded parent with a negated descendant, case-sensitive rule and literal braces.                         |
| [fd](https://github.com/sharkdp/fd/releases/tag/v10.5.2) 10.5.2                            |   20/24 | Case folding, literal braces, additional ignore files and Git local excludes.                              |
| `fdir` + [`gitignore-fs`](https://github.com/jedwards1211/gitignore-fs) 2.2.5              |   20/24 | Ancestor rules outside a repository, brackets in directory names, case sensitivity and Git local excludes. |

The [`fdir` crawler](https://github.com/thecodrr/fdir) owns directory traversal.
The [`ignore` matcher](https://github.com/kaelzhang/node-ignore) accepts
patterns relative to one directory. The working adapter reused the nested
rule translation from Waymark commit `82182d1`, configured case matching
explicitly and cached matchers by directory. Using a separate matcher for each
level requires care when a child rule restores a directory that the parent
matcher still considers excluded.

The [`gitignore-filter` filesystem adapter](https://github.com/BlairCurrey/gitignore-filter)
can take over that logic, but has little independent adoption. On December
17, 2026, the npm registry listed 523 dependents for [`fdir`](https://registry.npmjs.org/-/v1/search?text=fdir),
7,427 for [`ignore`](https://registry.npmjs.org/-/v1/search?text=ignore),
278 for [`ignore-walk`](https://registry.npmjs.org/-/v1/search?text=ignore-walk)
and zero for [`gitignore-filter`](https://registry.npmjs.org/-/v1/search?text=gitignore-filter).
These counts cover published packages. Private repositories and applications
can also use these libraries.

The standalone [`fd` file finder](https://github.com/sharkdp/fd/blob/v10.5.2/Cargo.toml#L35)
and ripgrep use the Rust [`ignore` walker](https://docs.rs/ignore/latest/ignore/struct.WalkBuilder.html).
Using either command in Waymark adds a native executable. The ripgrep test
used `--files`, hidden files, negative globs for `.git`, optional case folding
and disabled its config, parent rules, dot ignore files, Git local excludes,
global ignores and Git repository requirement. A positive inclusion glob can
override exclusions, so the test filtered the returned paths instead.

### Windows benchmarks for issue #31

On Windows with Node 24.24.0, a temporary Git repository held 20 Markdown
documents in separate directories below `docs`. The large cases added 100
groups below `Saved`, each with four three-level branches and one MDX file.
That adds 1,300 directories below `Saved`. Each case used three warm-ups and
11 timed in-process `scanDocuments` calls per implementation in rotating
order. Configuration loading and process startup were outside the timer.
An instrumented warm-up counted directory reads. All three implementations
returned the expected paths and the same full scan results.

Each cell gives median milliseconds / total directory reads. The last column
uses the `fdir` 6.5.0 and `ignore` 7.0.18 prototype.

| Case                                     | Globby 16.2.2 | Secretlint 14.1.0 | fdir + ignore |
| ---------------------------------------- | ------------: | ----------------: | ------------: |
| Small tree                               |    12.23 / 44 |        10.41 / 22 |     9.85 / 22 |
| `Saved/*`                                |  46.11 / 2646 |         9.45 / 23 |     9.22 / 23 |
| `Saved/**`                               |  28.97 / 1345 |         8.97 / 23 |     8.99 / 23 |
| `Saved/`                                 |     9.83 / 44 |         8.27 / 22 |     8.25 / 22 |
| Root rule restores one group             |  51.48 / 2646 |         9.91 / 36 |     9.54 / 36 |
| Nested rule restores one group           |  43.40 / 2646 |         9.74 / 36 |     8.91 / 36 |
| Only nested rules exclude groups         |  28.62 / 1446 |         8.51 / 23 |     8.46 / 23 |
| Visible nested configuration             |  50.99 / 2646 |        10.50 / 36 |     9.36 / 36 |
| Recursive inventory of one ignored group |  20.01 / 1336 |          0.97 / 2 |      0.62 / 0 |
| All groups visible                       |  78.84 / 2646 |     116.41 / 1323 |  89.07 / 1323 |
| `saved/*` with Git case folding          |  47.84 / 2646 |         9.03 / 23 |     8.24 / 23 |

With `Saved/*`, only the root, `docs`, its 20 children and `Saved` need
listing. In a separate run, Globby 17 also made 2,646 reads. A hard
`Saved/**` exclusion hid re-included files and a visible nested configuration.

A second benchmark compared 23 repository scenarios from 38 to 102,123 files.
It included Waymark, Playwright and VS Code snapshots, synthetic repositories,
scoped inventories and varying fractions of ignored build output. Each
implementation ran seven timed scans after two warm-ups and five timed CLI
processes after one warm-up. Markdown paths matched Git with Waymark
exclusions applied. The three CLIs agreed on output and exit status in all
23 scenarios. The prototype had the lowest median CLI time in 20 cases.
Secretlint led on the smallest repository and both scoped inventories.

The fully visible tree showed large timing fluctuations. A separate repeat
used one warm-up and nine fresh CLI processes per implementation and case.
The table reports median milliseconds for `waymark status` on a warm filesystem.

| Case                                                       | Globby | Secretlint | fdir + ignore |
| ---------------------------------------------------------- | -----: | ---------: | ------------: |
| VS Code 1.106.0 with one invalid frontmatter file excluded |    391 |        420 |           309 |
| 30,032 files in 3,152 directories                          |    339 |        505 |           264 |
| 50 packages with local rules                               |    382 |        426 |           305 |
| 102,122 files with `Saved/*`                               |    403 |        198 |           185 |
| Same files, all visible                                    |    459 |        857 |           365 |

The timings describe local prototypes from before Waymark adopted Git syntax
for configured exclusions. File layout, background load and
filesystem caching affect absolute times.

## Recommendation

Use `fdir` for traversal and `ignore` for Git pattern matching. Load rules
once per directory per scan and apply them before descending. Waymark owns
the translation of nested rules to Git-root-relative patterns, so retain
coverage for anchored rules, negations, and literal directory names.

Use the same matcher for configured patterns, with a separate rule list
relative to the Waymark root. This keeps a negation in one source from
overriding an exclusion in the other. Append built-in exclusions last.
In either source, `docs/*` excludes direct children, including directories.
A later `!docs/*/` keeps those directories open for discovery.

Case folding follows the Windows and macOS defaults. The scanner does
not read an explicit Git `core.ignoreCase` override.
