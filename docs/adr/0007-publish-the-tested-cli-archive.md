---
kind: adr
description: Explains why Waymark bundles the CLI in one build and publishes the exact npm archive tested at release time
tags: [architecture, cli, release]
---

# Publish the tested CLI archive

Waymark ships one Node.js executable. A coding agent starts a fresh process
for each discovery command, so loading the same dependency tree repeatedly
adds up. We bundle the CLI and its JavaScript dependencies with Rolldown.
The [startup measurements for issue #32](https://github.com/ysfaran/waymark/issues/32)
motivated this choice. Bundling also makes us responsible for shipping the
dependency notices and rebuilding when dependencies need updates.
`rollup-plugin-license` collects the notices and the build fails if a
bundled dependency lacks license text.

We build the publishable package in `cli/dist` and keep the source workspace
private. This lets npm pack the output directly without modifying the source
workspace or relying on a cleanup hook.

We list bundled libraries in `devDependencies` alongside build and test
tools, even when the CLI uses them at runtime. Listing them in `dependencies`
would make npm install a second copy of code already in the executable.
The build omits `devDependencies` from the published manifest and preserves
`dependencies` for packages the CLI needs installed separately.

Release Please can change the version and changelog after pull request
checks pass. We accept an extra integration run so we can test the exact
archive we publish from the tagged commit. Installing it offline outside
the checkout exposes missing files and imports that workspace dependencies
could hide. Repacking after testing would leave the published bytes unverified.
