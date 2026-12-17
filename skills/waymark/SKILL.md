---
name: waymark
description: Use the Waymark CLI to discover context and add vocabulary or documents.
---

# Discover context

Use the active package manager's local binary runner; usually `npx waymark`.

1. Run `waymark show scopes`; select relevant scopes.
2. Put the category first and separate scopes with spaces, as in `waymark show kinds --scopes backend frontend` and `waymark show tags --scopes backend frontend`. Omit `--scopes` when none apply.
3. Run `waymark find` with the selected scopes, kinds, and tags. Use space-separated values, as in `waymark find --scopes backend frontend --kinds guide reference --tags testing security --show kind tags`. Use `--require-tags testing security` to require both tags.
4. Run `waymark find --grep '<pattern>'` for domain nouns and specific terms from the user request, without metadata filters. Read relevant matches before working.
5. Refine or broaden noisy or incomplete results. `--grep` matches document bodies with a regular expression, ignoring case by default. Use `--grep-invert '<pattern>'` to exclude matches and `--filter '<expression>'` for Boolean metadata filters.

# Add vocabulary or documents

For new-document scans, start with `waymark ls --recursive --unregistered`.

1. Run `waymark status` and `waymark show`; inspect the config, target documents, and nearby registrations.
2. Reuse matching vocabulary. Add only durable distinctions:
   - **Scopes:** where a document applies; flat, plural, and stable—not individual files.
   - **Kinds:** why an agent reads a document; exactly one per document.
   - **Tags:** recurring topics; plural. Skip one-off labels.
3. Reconcile overlaps and synonyms. Declare lowercase kebab-case identifiers in the config before use; descriptions should explain selection.
4. Preserve frontmatter. Add non-empty `kind` and `description`, plus applicable `scopes` and `tags`; descriptions say when the document is useful.
5. Follow `require-namespace` and `require-scopes`. Put namespaced fields under `waymark:`; never mix flat and namespaced metadata. Omit empty optional fields unless the repository keeps them.
6. Validate with `waymark status` and a representative `waymark find`.
