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

For mixed repositories, propose assignments and confirm ambiguous choices
with the user. A shared scope can cover general guidance. A temporary scope
can keep documents accessible while the team sorts them.

```yaml
enableScopes: true
scopes:
  payments: Payment processing
  shared: Guidance across repository areas
  pending: Documents awaiting scope review
```

Add `scopes: [pending]` beside the document's `kind`, under `waymark:` if
namespaced. Replace it as each document is reviewed. These are ordinary
scopes. Selecting `payments` alone will not include `shared` or `pending`.

Run `waymark status` and follow the steps printed by `waymark discover`.
Check that previously registered documents remain reachable. Update any
manual discovery sequence in agent instructions to use the local runner
with `waymark discover`.
