---
kind: adr
description: Explains why ignore patterns use platform defaults and when to consider a case-sensitivity override
tags: [architecture, waymark-documents, waymark-config]
---

# Use platform defaults for ignore patterns

Waymark matches `.gitignore` and configured `ignore` patterns without regard
to case on Windows and macOS. Matching is case-sensitive on other platforms.
For example, `saved/` excludes `Saved/` on Windows and macOS. On Linux the
same rule leaves `Saved/` visible.

Waymark uses the platform reported by Node.js. It does not read Git's
`core.ignoreCase` or probe the filesystem. This keeps discovery independent
of a Git installation and avoids starting another process for every scan.
In our [comparison of Git configuration readers](../research/markdown-file-discovery-and-ignore-libraries.md#reading-coreignorecase-without-spawning-git),
the JavaScript parsers missed settings in linked worktrees or included
files. The native binding handled those cases but would require shipping
platform-specific binaries.

This choice can produce different results from Git on a case-sensitive
macOS volume, a Windows drive accessed through WSL, or a repository with
an explicit Git override. Use the spelling on disk for patterns intended
to work across platforms. If users report missed or wrongly included
documents because of this mismatch, revisit an explicit Waymark setting.
