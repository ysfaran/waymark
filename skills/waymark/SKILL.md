---
name: waymark
description: Upgrade waymark-docs, migrate Waymark configuration and frontmatter, or register documents and maintain vocabulary and metadata.
---

Use the active package manager's local binary runner, usually `npx waymark`.
For document discovery, run `waymark discover` and follow its guidance.

# Upgrade Waymark

When updating `waymark-docs` or fixing validation errors after an upgrade,
check the previous and target versions in the manifest and lockfile. Read
[the migration guide](references/migrations.md) and apply the relevant changes
in order. Update the dependency with the repository's package manager and
verify the result with `waymark status` and `waymark discover`.

# Add vocabulary or documents

For new-document scans, start with `waymark ls --recursive --unregistered`.

1. Run `waymark status` and `waymark show`; inspect the config, target documents, and nearby registrations.
2. Reuse matching vocabulary. Add only durable distinctions:
   - **Scopes:** where a document applies. When `enableScopes` is true or omitted, assign at least one declared scope per document. When false, omit scopes entirely.
   - **Kinds:** why an agent reads a document; exactly one per document.
   - **Tags:** recurring topics; plural. Skip one-off labels.
3. Reconcile overlaps and synonyms. Declare lowercase kebab-case identifiers in the config before use; descriptions should explain selection.
4. Preserve frontmatter. Add non-empty `kind` and `description`, plus applicable `scopes` and `tags`; descriptions say when the document is useful.
5. Follow `require-namespace`. Put namespaced fields under `waymark:` and never mix flat and namespaced metadata. Omit empty optional fields unless the repository keeps them.
6. Validate with `waymark status` and a representative `waymark find`.
