---
kind: agent-guide
description: Guides agents upgrading waymark-docs through changes to scope settings, document metadata and CLI commands
tags: [agents, cli, waymark-config, waymark-metadata]
---

# Waymark migrations

Apply each change between the previous and target versions, oldest first.
Check the configuration, document frontmatter, scripts and agent instructions.

## 0.5.0

Replace `waymark find --query` and `-q` with `waymark find --grep` and a
regular expression. Escape regex characters when matching literal text.

## 0.6.0

- Put the category before `--scopes`, as in `waymark show tags --scopes backend`.
- Review `ignore` patterns under Git ignore rules. Anchor root-only patterns
  such as `/vendor/` and `/*.md`. To ignore direct files in `docs` but keep
  subdirectories visible, follow `docs/*` with `"!docs/*/"`.

## 0.7.0

Remove `require-scopes` from `waymark.yml` or `waymark.yaml`. Inspect actual
scope use before choosing a replacement. The old value `false` allowed both
scoped and unscoped documents.

| Existing Waymark Documents | Migration                                                                           |
| -------------------------- | ----------------------------------------------------------------------------------- |
| All have scopes            | Keep the declarations and metadata. `enableScopes` defaults to `true`.              |
| None have scopes           | Set `enableScopes: false` and remove unused scope declarations.                     |
| Some have scopes           | Keep scopes enabled and assign each remaining document at least one declared scope. |

You can use a `general` scope for shared documents or a `temp` scope during migration.
