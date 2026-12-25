# 🪧 Waymark

[![npm version](https://img.shields.io/npm/v/waymark-docs.svg)](https://www.npmjs.com/package/waymark-docs)

> **Beta (0.x)** — Breaking changes can ship in minor releases alongside new
> features. Check the [changelog](https://github.com/ysfaran/waymark/blob/main/CHANGELOG.md)
> before upgrading. We'll release 1.0 once Waymark has proven stable in real projects.

Waymark is a CLI that helps you steer coding agents toward the right repository
docs for each task.

![An agent uses Waymark to find the decision behind the /menu redirect and recommends keeping it because printed QR codes on restaurant tables still point to it.](https://raw.githubusercontent.com/ysfaran/waymark/main/docs/assets/waymark-demo.gif)

Add structured frontmatter to existing Markdown or MDX files. Agents can then
filter docs by metadata and preview paths and descriptions before deciding
which files to open. Waymark is as easy to set up as file-based navigation,
but remains deterministic and token-efficient. Unlike RAG or MCP-backed
retrieval, it needs no ranking, maintained index or retrieval infrastructure.

Each document has three searchable metadata dimensions:

1. **Scope:** Where does this document apply? (`backend`, `search-service`)
2. **Kind:** What role does this document serve? (`convention`, `agent-guide`, `adr`)
3. **Tags:** What topics does it cover? (`testing`, `typescript`)

![Waymark reduces the effort required to find relevant context without retrieval infrastructure.](https://raw.githubusercontent.com/ysfaran/waymark/main/docs/assets/why-waymark.svg)

## Table of contents

- [Installation](#installation)
- [Quick start](#quick-start)
- [Commands](#commands)
  - [`waymark init`](#waymark-init)
    - [Ignoring files and directories](#ignoring-files-and-directories)
  - [`waymark status`](#waymark-status)
  - [`waymark discover`](#waymark-discover)
  - [`waymark show`](#waymark-show)
  - [`waymark find`](#waymark-find)
  - [`waymark ls`](#waymark-ls)
  - [`waymark help`](#waymark-help)
- [Contributing](#contributing)

## Installation

Install the Waymark skills for your coding agent.

```sh
npx skills add ysfaran/waymark --skill "*"
```

- `waymark` _(agents can invoke automatically)_ — Register documents and maintain their metadata.
- `waymark-setup` _(user-invokable only)_ — Install the Waymark CLI and set it up in a repository.
- `waymark-retro` _(user-invokable only)_ — Review a completed task's Waymark journey and propose fixes.

For manual installation, choose the command for your package manager.

```sh
pnpm add -D waymark-docs
yarn add -D waymark-docs
bun add -d waymark-docs
npm install --save-dev waymark-docs
```

## Quick start

1. Install the skills in the repository you want to set up.

   ```sh
   npx skills add ysfaran/waymark --skill "*"
   ```

2. Ask your coding agent to use `waymark-setup`. This one-time interactive
   setup installs the CLI, configures the repository, registers useful
   documents and adds this instruction to `AGENTS.md`, `CLAUDE.md` or an
   equivalent file.

   > Run `waymark discover` before non-trivial tasks and follow its guidance.

3. Review the generated `waymark.yml`, then give a fresh agent a non-trivial
   task. Confirm it follows the guidance from [`waymark discover`](#waymark-discover)
   and reads the relevant documents before working.

## Commands

| Command            | Purpose                                                   |
| ------------------ | --------------------------------------------------------- |
| `waymark init`     | Create a starter configuration                            |
| `waymark status`   | Validate and summarize the repository                     |
| `waymark discover` | Guide agents to relevant Waymark Documents                |
| `waymark show`     | List declared scopes, kinds and tags                      |
| `waymark find`     | Find registered documents across the repository           |
| `waymark ls`       | Audit registered or unregistered documents in a directory |
| `waymark help`     | Show CLI or command-specific help                         |

### `waymark init`

Create a starter configuration in the current directory.

```text
Usage: waymark init [options]

Create a starter Waymark configuration

Options:
  -h, --help  display help for command
```

```sh
npx waymark init
```

The generated file explains metadata namespacing and includes declarations to
replace with your own scope, kind and tag:

```yaml
# When true, document metadata must be nested under a `waymark` frontmatter key.
require-namespace: false
# When true, every waymark document must declare at least one scope.
require-scopes: false
scopes:
  example-scope: Explain the repository area represented by this scope
kinds:
  example-kind: Explain when agents should read this kind of document
tags:
  example-tag: Explain the topic represented by this tag
```

The `scopes` map is optional, so existing configurations remain valid. Document
scopes are flat declared identifiers: they express applicability independently
of file paths and do not inherit from one another. Documents may omit `scopes`
unless `require-scopes: true` is configured.

`init` never overwrites an existing configuration and does not allow a nested
configuration beneath another Waymark root.

#### Ignoring files and directories

Waymark automatically respects `.gitignore` files. To hide additional paths
from Waymark, add `ignore` to `waymark.yml` or `waymark.yaml`. Each entry uses
[Git ignore syntax](https://git-scm.com/docs/gitignore#_pattern_format)
relative to the directory containing the configuration. Use `/` as the path
separator on every platform. Matching ignores case on Windows and macOS.
As in Git, each `?` matches one UTF-8 byte. For example, `a??.md` matches
`aé.md` because `é` takes two bytes. Use the literal name for an exact match.

```yaml
ignore:
  - vendor/ # Skip vendor directories at any depth
  - /docs/generated/ # Skip only this directory at the Waymark root
  - /drafts/* # Skip every direct child of drafts
  - "!/drafts/guide.md" # Keep this one file
```

The last matching rule wins within `ignore`. Quote patterns beginning with
`!`, `*` or `#` so YAML reads them as strings. Waymark skips excluded directories
entirely, including any nested configurations. A rule like `/drafts/` would
prevent the exception above from working because Waymark would never enter
the directory.

Waymark and Git rules apply independently. A `!` rule can only undo an
exclusion from the same source. Waymark always skips `.git/`, `.agents/skills/`,
`.claude/skills/`, `CLAUDE.md` and `AGENTS.md` at any depth. It checks paths
regardless of whether Git tracks them.

**Migrating from earlier Waymark globs**

| Previous pattern | What it matches now                                    | How to keep the previous behavior                                    |
| ---------------- | ------------------------------------------------------ | -------------------------------------------------------------------- |
| `docs/*`         | Direct files and directories, including their contents | Use `docs/*` followed by `'!docs/*/'` to keep subdirectories visible |
| `*.md`           | Markdown files at any depth                            | Use `/*.md` for files at the root                                    |
| `vendor/`        | Directories named `vendor` at any depth                | Use `/vendor/` for the root directory only                           |
| `./docs/`        | No paths                                               | Use `/docs/`                                                         |

Existing patterns such as `docs/generated/**` and `vendor/**` still exclude
all descendants of those directories.

### `waymark status`

Validate the Waymark configuration and all discovered Waymark Documents, then
print the repository root and counts for registered documents, unregistered
documents, scopes, kinds and tags. Invalid repositories produce diagnostics
and a non-zero exit code, which makes this command suitable for CI.

```text
Usage: waymark status [options]

Validate and summarize the Waymark repository

Options:
  -h, --help  display help for command
```

Validate the repository:

```sh
npx waymark status
```

### `waymark discover`

Start with `waymark discover`. Choose the descriptions that fit your task
and follow the examples it prints. Each step validates the whole repository.

```text
waymark discover [--all | --scopes <scope...>] [--kinds <kind...>] [--tags <tag...>]
```

**With scopes**, the first step shows only scopes used by documents, even in
a small repository. For a partial refund, you might choose payments, then
narrow a large selection to refund guides.

```sh
waymark discover
waymark discover --scopes payments
waymark discover --scopes payments --kinds guide --tags refunds
```

**Without scopes**, discovery skips straight to files or to the kinds and
tags in use. For example, to find refund documents across the repository:

```sh
waymark discover
waymark discover --tags refunds
```

With one to five matches, read the relevant files from the paths and
descriptions shown. With six or more, choose a kind, a tag or both. Once you
supply either filter, you get all matching paths, even for large selections.
If nothing matches, relax the filters.

Separate values with spaces or commas, or repeat a flag. Any value within
each flag matches, and every supplied flag must match. A document matching
multiple scopes appears once. Explicit scopes exclude unscoped documents.
Use `waymark discover --all` to skip scope selection and include them.
Without `--scopes`, kind and tag filters apply repository-wide.

Proceed when the documents answer your question. If no descriptions fit or
an error code remains unexplained, you can search document bodies across
the repository with `waymark find --grep 'REFUND_LIMIT'`.

### `waymark show`

List the declared scope, kind and tag vocabulary with descriptions and document
usage counts. Pass a category to show only that vocabulary. `--scopes` narrows
kind and tag counts to documents matching any selected scope and omits values
unused by that selection.

```text
Usage: waymark show [category] [options]

List declared scopes, kinds, and tags

Arguments:
  category             list only scopes, kinds, or tags (choices: "scopes",
                       "kinds", "tags")

Options:
  --scopes <scope...>  select documents matching any scope
  -h, --help           display help for command

Separate scopes with spaces or commas, or repeat --scopes.
Put the category before --scopes. Each value after --scopes names a scope.
  waymark show tags --scopes backend frontend
```

```sh
npx waymark show
npx waymark show scopes
npx waymark show kinds --scopes backend search-service
npx waymark show tags --scopes backend frontend
```

To list tags for `backend`, use `waymark show tags --scopes backend`.
`waymark show --scopes backend tags` now selects two scopes, `backend` and `tags`.

### `waymark find`

Find registered Waymark Documents across the repository. With no filters,
`find` returns every registered document in deterministic path order.

```text
Usage: waymark find [options]

Discover Waymark Documents

Options:
  --scopes <scope...>          match any scope
  -k, --kinds <kind...>        match any kind
  -t, --tags <tag...>          match any tag
  -T, --require-tags <tag...>  require every tag
  -f, --filter <expression>    match a boolean filter expression
  -g, --grep <pattern>         include bodies matching a regular expression
                               (case-insensitive by default)
  -G, --grep-invert <pattern>  exclude bodies matching a regular expression
                               (case-insensitive by default)
  -s, --show <field...>        show selected metadata fields (defaults to all)
  --json                       return a flat JSON array
  --tree                       output documents as directory tree
  -h, --help                   display help for command

Separate list values with spaces or commas, or repeat the option.
  waymark find --kinds guide reference --tags gameplay abilities --show kind tags
```

`--scopes`, `--kinds` and `--tags` each match any listed value. `--require-tags`
requires every listed tag. Different options combine with AND. A scope filter
excludes documents that declare no scope.

```sh
# Scope is backend OR search-service, kind is adr OR convention, and at least
# one tag is typescript OR architecture
npx waymark find --scopes backend search-service --kinds adr convention --tags typescript architecture

# Kind is adr, and both architecture AND typescript tags are required
npx waymark find --kinds adr --require-tags architecture typescript
```

The four simple filters and `--show` accept space-separated values, commas and
repeated options. These commands are equivalent.

```sh
npx waymark find --kinds adr convention
npx waymark find --kinds adr,convention
npx waymark find --kinds adr --kinds convention
```

Use `--tags game design` for two tags. Quoting `"game design"` passes one
invalid identifier. For `--grep`, `--grep-invert` and `--filter`, quote any
pattern or expression containing spaces so it stays a single argument.

Use `-g`/`--grep` to include documents whose bodies match a regular expression
and `-G`/`--grep-invert` to exclude matches. Both work with metadata filters.
Matching ignores case by default.

```sh
npx waymark find --grep '<pattern>' --grep-invert '<exclude-pattern>'
```

`--grep` replaces `--query` and `-q`.

Use `--filter` for advanced Boolean expressions over metadata with `scope:`,
`kind:`, `tag:`, `NOT`, `AND`, `OR` and parentheses:

```sh
npx waymark find --filter 'scope:backend AND (kind:adr OR kind:convention) AND tag:typescript AND NOT tag:architecture'
```

`--filter` cannot be combined with `--scopes`, `--kinds`, `--tags` or
`--require-tags`.

By default, line, JSON and tree output include scopes, kind, tags and
description in that order. Use `--show` to select a non-empty subset:

```sh
npx waymark find --kinds convention --show kind description
```

Return structured output for scripts and agents:

```sh
npx waymark find --tags typescript --show kind description --json
```

Or visualize matching documents by directory:

```sh
npx waymark find --kinds adr convention --show kind --tree
```

`--json` and `--tree` are mutually exclusive. A search with no matches succeeds
and returns an empty result.

### `waymark ls`

Inventory Markdown and MDX registration within a directory. By default, `ls`
inspects only the current directory and lists registered Waymark Documents.
Paths are returned relative to the repository root in deterministic order.

```text
Usage: waymark ls [options] [directory]

Inventory document registration in a directory

Arguments:
  directory           directory to inspect (defaults to the current directory)

Options:
  -R, --recursive     inspect directories recursively
  -u, --unregistered  list only unregistered documents
  -h, --help          display help for command
```

List registered documents directly inside `docs`:

```sh
npx waymark ls docs
```

Include all nested directories:

```sh
npx waymark ls --recursive docs
```

Find Markdown and MDX files that are missing Waymark metadata:

```sh
npx waymark ls -R --unregistered docs
```

`ls` respects the same [ignore rules](#ignoring-files-and-directories) as `status`.
The selected directory must be inside the repository root.
On POSIX systems, the path to the Waymark root or the directory passed to `ls`
cannot contain a literal backslash. The file walker would treat it as a directory
separator.

### `waymark help`

Show the command list or detailed help for one command:

```sh
npx waymark --help
npx waymark help find
npx waymark find --help
```

## Contributing

See [CONTRIBUTING.md](CONTRIBUTING.md) for development setup and checks.
