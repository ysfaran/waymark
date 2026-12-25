---
kind: agent-guide
description: Read before pushing or submitting changes for required checks, commit conventions and breaking change policy
tags: [agents, code-quality, release]
---

# Contributing

## Setup

Waymark uses Node.js 24 and pnpm.

```sh
nvm install
corepack enable pnpm
pnpm install --frozen-lockfile
pnpm build
```

To use the repository's optional skills in Codex or Claude Code, restore
the versions in `skills-lock.json` with the following command.

```sh
pnpm skills:install
```

After editing a local skill in `skills/`, run `pnpm skills:refresh`.
To update external skills, run `pnpm exec skills update --project`.
Review and commit the resulting lockfile changes.

Both agents read `AGENTS.md`. If you used the old installer, remove its
generated root `CLAUDE.md` after checking it contains no custom instructions.

Run the CLI directly from TypeScript during development:

```sh
pnpm --filter waymark-docs dev -- --help
```

`pnpm build` creates the npm package in `cli/dist`. Try it with
`node cli/dist/cli.js --help`.

## Checks

Run these before submitting a change:

```sh
pnpm check
```

Use `pnpm format` to format the repository.

To test an existing CLI archive, set `WAYMARK_TARBALL` to its
absolute path and run `pnpm --filter waymark-docs test:integration`.

## Commit messages

Use [Conventional Commits](https://www.conventionalcommits.org/) so automated
releases can calculate the next version and changelog. When pull requests are
squash-merged, make the pull request title conventional too.

Examples:

```text
feat(cli): add JSON output
fix(config): report invalid YAML locations
docs: clarify filter syntax
```

During `0.x`, we accept breaking changes without requiring backward compatibility.
Mark breaking features with `!` and keep the migration instructions in the
squash commit's `BREAKING CHANGE:` footer so they appear in the changelog.

```text
feat(cli)!: accept space-separated values in find and show

BREAKING CHANGE: Put the category before --scopes in waymark show.
Replace waymark show --scopes backend tags with waymark show tags --scopes backend.
```

See [RELEASING.md](RELEASING.md) for the release process.
