---
kind: adr
description: Explains Playwright-style grep patterns, their matching contract, and removal of literal query options
tags: [architecture, cli, waymark-documents]
---

# Use grep patterns for document content

Waymark will replace `--query` and `-q` with Playwright-style `-g`/`--grep`
and `-G`/`--grep-invert`, using JavaScript regular expressions to include and
exclude document bodies. Coding agents already know regex syntax and can
express identifier variants explicitly, such as `sample[\s_./-]*record`, without
a new normalization or fuzzy-query language. The supporting comparison is in
[CLI content query matching](../research/cli-content-query-matching.md), and
the change follows the discussion in [issue #25](https://github.com/ysfaran/waymark/issues/25).

Plain patterns ignore case. As in the inspected Playwright implementation,
`/pattern/` supplies an explicit case-sensitive regex and `/pattern/i` ignores
case; explicit flags are limited to `g` and `i`. Matching starts fresh for each
document, including with `g`. Patterns search the complete Markdown or MDX body,
excluding frontmatter and file paths; JavaScript's usual anchor and newline
semantics apply. Spaces remain literal, and no identifier normalization occurs.

Both content options combine with either metadata-filter syntax using AND;
an exclusion match always removes the document. An omitted inclusion pattern
includes every metadata match. An empty regex matches every body, so an empty
inclusion changes nothing and an empty exclusion removes everything. Invalid
regexes fail with an option-specific diagnostic and no result output. No
matches remain a successful discovery result.

This intentionally removes the old literal-search options without aliases.
Escape regex metacharacters and surrounding slashes when migrating literal
searches. We accept that caller responsibility in exchange for an established,
expressive pattern language with no dependency on an external grep executable.
Metadata validation, output formats, and deterministic path ordering remain
governed by the existing discovery decisions.
