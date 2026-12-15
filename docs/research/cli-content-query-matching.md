---
kind: research
description: Compares CLI matching across spaces, separators, and identifiers for Content Pattern design
tags: [cli, waymark-documents]
---

# CLI content query matching

## Research question

How do established CLIs handle queries such as `sample record` when the text
contains `SampleRecord`, `sample-record`, `sample_record`, or `samplerecord`? What
precedent supports broader default Content Query matching and an explicit
literal mode for [issue #25](https://github.com/ysfaran/waymark/issues/25)?

## Status

Complete for the primary sources listed below. Supporting evidence for triage,
not an architectural decision or an implementation specification.
The selected Playwright-style approach is recorded in
[ADR-0006](../adr/0006-use-grep-patterns-for-document-content.md).

## Last updated

2026-12-11.

## Scope and method

Read official manuals, project documentation, and source for ripgrep, Git grep,
Playwright Test, fzf, skim, zoxide, and ugrep. Distinguish documented behavior from deductions
about the issue's examples. fzf, skim, and zoxide were not installed locally;
their examples below are derived from documentation, not reported executions.

This continues the CLI ergonomics investigation in
[CLI filter syntax conventions](cli-filter-syntax-conventions.md), which
examines metadata-filter algebra rather than body matching.

## Findings

### Content-search tools preserve the supplied pattern

**ripgrep** uses regular expressions by default. `-i` ignores case, `-S` uses
smart case, and `-F` treats the pattern as a fixed string. A plain space in
`sample record` therefore remains part of the pattern; case folding alone does
not make it match `SampleRecord`. [ripgrep guide][ripgrep-guide]

**Git grep** similarly defaults to basic regular expressions, provides `-i`
for case-insensitive matching and `-F` for fixed strings, and does not give
spaces identifier-normalization semantics. Multiple `-e` patterns are ORed;
`--and` combines expressions on a line. `--all-match` restricts files to those
having matches for all OR-combined patterns somewhere in the file; that is
different from requiring an adjacent phrase. [Git grep manual][git-grep]

**Interpretation:** these are useful precedents for a literal escape hatch,
but their default query model addresses precise text search rather than
forgiving discovery.

### Playwright Test uses explicit regular expressions

Playwright Test's `-g`/`--grep` includes tests matching a regular expression;
`-G`/`--grep-invert` excludes matching tests. Matching targets a composite
string of project name, file name, nested `test.describe` titles, test title,
and tags, separated by spaces. It is not limited to the final test title.
[CLI reference][playwright-cli], [configuration reference][playwright-grep]

In the `main` source inspected on 2026-12-11, the CLI forwards the query to
the runner, which calls `forceRegExp`. A plain query becomes
`new RegExp(pattern, 'gi')`; `/pattern/` and `/pattern/i` syntax supplies explicit
flags instead. The title matcher resets `lastIndex` before `RegExp.test`.
These are implementation details of the inspected revision, not a guarantee
about every installed release. [CLI action][playwright-actions],
[runner filtering][playwright-tasks], [regex helper][playwright-util]

Consequently, a query `sample record` requires that actual space and does not
automatically match `SampleRecord` or `sample-record`. `sample.*record` can allow
intervening text; `sample[\s_./-]*record` explicitly permits selected separators
or no separator. These are deductions from the regex matcher, not executed
Playwright tests. Regex metacharacters remain active; shell quoting preserves
the argument but does not make it a fixed string. The helper passes the body
to the `RegExp` constructor, so an internal `/` need not be escaped as it would
inside a JavaScript regex literal. [regex helper][playwright-util]

For multiple tags, Playwright documents regex alternation for OR and lookaheads
for AND. Spaces do not become an implicit AND operator, and there is no fuzzy
or identifier-normalization pass in the inspected filtering path.
[tag filtering][playwright-tags], [runner filtering][playwright-tasks]

### Fuzzy finders start broad and offer exact matching

**fzf** defaults to fuzzy matching and extended query syntax. Each ordinary
term can match its characters in order with gaps. Spaces separate independent
terms, so `sample record` can match `SampleRecord`, but also `RecordSample` or
`sample ... unrelated words ... record`. The author's documentation explicitly
warns that `git add` also matches an item with `add` before `git`.
[fzf search syntax][fzf-syntax]

`-e`/`--exact` changes ordinary terms to exact substrings, and `--no-extended`
disables the term grammar. They are separate controls: `fzf -i -e` with query
`sample record` still requires two substrings rather than one literal phrase;
`fzf -i -e --no-extended` treats the whole query as one case-insensitive
substring. fzf defaults to smart case; `-i` explicitly ignores case. Its
`--literal` option concerns Latin-letter normalization, not literal phrase
matching. [fzf manual][fzf-manual], [query parser][fzf-parser]

fzf's algorithm rewards word boundaries, camelCase transitions, and
consecutive matches, while penalizing gaps. This changes scoring, rather than
making separator spellings equivalent. A hyphen present in a fuzzy term must
still be matched; `sample-record` is not automatically equivalent to
`SampleRecord`. [fzf matching algorithm][fzf-algorithm]

**skim** also defaults to fuzzy search, adopts fzf-style token syntax, and
interprets whitespace as AND between terms. It provides `-e`/`--exact` and a
separate regex mode. This is a second example of broad discovery first, with
an explicit stricter mode. It is not evidence that camelCase and punctuation
are normalized symmetrically. [skim README][skim-readme],
[skim manual][skim-manual]

### Broad matching need not mean arbitrary character gaps

**zoxide** documents case-insensitive matching of all supplied terms in order
within a path. Thus `z fo ba` can match `/foo/bar`, while the reverse order
does not match. Slashes supplied in the query matter, and its final-component
rule further constrains matches. This demonstrates a middle ground between a
literal phrase and fzf's unordered fuzzy terms, although it is designed for
paths and ranks by frecency. [zoxide matching algorithm][zoxide-algorithm]

**ugrep** exposes an optional Boolean query mode: `-% 'foo bar'` requires both
terms on a line, while `-%% 'foo bar'` requires them somewhere in the file.
Double-quoted phrases preserve adjacency in that grammar; `-F` makes term
patterns literal. Its separate `-Z` fuzzy mode tolerates bounded character
edits, such as a missing or substituted character. Neither mode is the same
as treating word separators and identifier boundaries as equivalent.
[ugrep manual and examples][ugrep]

## Worked comparison

The following are deductions from the documented semantics, with
case-insensitive matching explicitly enabled. fzf's default smart-case rule
is otherwise a separate source of differences.

| Candidate text          | Literal query `sample record` | fzf query `sample record` | fzf query `sample-record` |
| ----------------------- | ----------------------------- | ------------------------- | ------------------------- |
| `sample record`         | yes                           | yes                       | no                        |
| `SampleRecord`          | no                            | yes                       | no                        |
| `sample-record`         | no                            | yes                       | yes                       |
| `sample_record`         | no                            | yes                       | no                        |
| `samplerecord`          | no                            | yes                       | no                        |
| `RecordSample`          | no                            | yes                       | no                        |
| `sample pending record` | no                            | yes                       | no                        |

The fzf columns follow its term parser and subsequence matcher; they illustrate
why simply copying a fuzzy finder would broaden more than spacing tolerance.
[fzf query parser][fzf-parser], [fzf matching algorithm][fzf-algorithm]

## Local verification

Temporary fixture checks used ripgrep 16.0.0 and Git 2.50.1 (Apple Git-155).
`rg --no-config -i 'sample record'` (also with `-F`) and Git grep's basic-regex
query matched `sample record` and `subsample records`, but not the identifier
variants. The explicit regex `sample[[:space:]_./-]*record` also matched all
requested spellings, including dot/slash variants, while excluding reversed or
distant terms. Git grep's `-i -F -e sample --and -e record` admitted those broader
cases too. These are local observations, not a proposed implementation:
separator tolerance and word boundaries are separate decisions, and literal
substring matching already admits `subsample records`.

## Implications for Waymark

The following is design inference, not a claim that the surveyed tools have
one shared convention:

1. A broad default with an explicit literal option has established precedent
   in discovery tools. Preserving literal matching as the default is not
   required by general CLI convention.
2. The issue's desired equivalence is narrower than fuzzy matching. Favor
   adjacent matching tolerant of case, the listed separators, and identifier
   boundaries as the default, with a literal opt-out. Decide separately whether
   unrelated intervening words, reversed terms, abbreviations, or typos should
   match. The surveyed tools establish precedents, not a requirement to add
   those broader behaviors.
3. Keep case handling separate from exactness. If the escape hatch preserves
   today's behavior, describe it as a case-insensitive literal substring;
   do not leave readers to infer case sensitivity from `--exact`.
4. A literal fallback should consume the complete supplied query. fzf shows
   why exact terms and an exact phrase are different contracts.
5. Explicitly decide the compact lowercase case. Splitting `SampleRecord` is
   possible from case boundaries; splitting `samplerecord` into known words
   is not available from spelling alone. Matching both to `sample record`
   needs an additional rule, such as compact comparison, with its own
   false-positive examples (`a bc` versus `ab c`).

At the start of issue #25, Waymark defined a Content Query as a case-insensitive
literal substring. The later decision replaces that contract with Content
Patterns in [CONTEXT.md](../../CONTEXT.md), the [README](../../README.md), and
the [Waymark skill](../../skills/waymark/SKILL.md). Deterministic
normalization is compatible with
[ADR-0001](../adr/0001-keep-document-discovery-deterministic.md), provided
selection still follows explicit criteria and results remain ordered by
repository-relative path. Copying relevance scores or frecency ordering would
conflict with that ADR's current ordering rule.

[ripgrep-guide]: https://github.com/BurntSushi/ripgrep/blob/master/GUIDE.md
[git-grep]: https://git-scm.com/docs/git-grep
[playwright-cli]: https://playwright.dev/docs/test-cli
[playwright-grep]: https://playwright.dev/docs/api/class-testconfig#test-config-grep
[playwright-tags]: https://playwright.dev/docs/test-annotations#tag-tests
[playwright-actions]: https://github.com/microsoft/playwright/blob/main/packages/playwright/src/cli/testActions.ts
[playwright-tasks]: https://github.com/microsoft/playwright/blob/main/packages/playwright/src/runner/tasks.ts
[playwright-util]: https://github.com/microsoft/playwright/blob/main/packages/playwright/src/util.ts
[fzf-syntax]: https://junegunn.github.io/fzf/search-syntax/
[fzf-manual]: https://github.com/junegunn/fzf/blob/master/man/man1/fzf.1
[fzf-parser]: https://github.com/junegunn/fzf/blob/master/src/pattern.go
[fzf-algorithm]: https://github.com/junegunn/fzf/blob/master/src/algo/algo.go
[skim-readme]: https://github.com/skim-rs/skim#search-syntax
[skim-manual]: https://github.com/skim-rs/skim/blob/master/man/man1/sk.1
[zoxide-algorithm]: https://github.com/ajeetdsouza/zoxide/wiki/Algorithm
[ugrep]: https://ugrep.com/
