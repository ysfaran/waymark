---
kind: research
description: Explains why Waymark ignores installed agent skills and how to reproduce a restore
tags: [agents, cli]
---

# Installed agent skills

## Research question

Should Waymark commit installed skills so a fresh checkout gets the same
instructions?

## Status

Research complete. Waymark now uses a version 2 lockfile.

## Last updated

2026-12-25.

## Findings

The [CLI maintainers](https://github.com/vercel-labs/skills/blob/cf40f6eb937e8ec9212250622e95d59b276f6802/docs/commands.md#L378-L388)
recommend committing authored skills, `.gitignore` and `skills-lock.json`,
ignoring installed copies and restoring them after cloning. Their
[newer lock format](https://github.com/vercel-labs/skills/blob/cf40f6eb937e8ec9212250622e95d59b276f6802/README.md#L64-L83)
records Git commits for restore.

Waymark previously [pinned 1.5.14](https://github.com/ysfaran/waymark/blob/7546f20d9d8d3cabc0ca91d6016580db3839e557/package.json). Its
[`experimental_install`](https://github.com/vercel-labs/skills/blob/v1.5.14/src/install.ts#L17-L74)
groups Waymark's skills by source and optional ref, then runs `add` by name
into `.agents/skills/`. [Waymark's old installer](https://github.com/ysfaran/waymark/blob/7546f20d9d8d3cabc0ca91d6016580db3839e557/install-skills.sh) created
the Claude links. Restore skips verification against the old `computedHash`.
[`add` writes a fresh hash](https://github.com/vercel-labs/skills/blob/v1.5.14/src/add.ts#L1853-L1892)
after installation.

[Waymark's v1 lock](https://github.com/ysfaran/waymark/blob/7546f20d9d8d3cabc0ca91d6016580db3839e557/skills-lock.json) lists local `./skills` and external
`mattpocock/skills` without a ref. The [Git clone](https://github.com/vercel-labs/skills/blob/v1.5.14/src/git.ts#L191-L199)
therefore follows the upstream default branch. Two restores of the same
Waymark revision can install different instructions and change the lockfile.

For example, the lock lists `resolving-merge-conflicts`. The upstream
maintainer [removed the skill](https://github.com/mattpocock/skills/commit/daa01d8aa68ad5c61b68970ec2018d0ce9567be6)
and [archived its documentation](https://github.com/mattpocock/skills/blob/688f28b1fffc493a91d0d92f4a41ec1a8a853194/docs/engineering/resolving-merge-conflicts.md).
A restore from the default branch cannot recover that entry.

## GitHub examples

These examples illustrate different choices. They do not measure how common
each approach is.

- [MIT Open Learning](https://github.com/mitodl/ol-infrastructure/blob/c03ee024e607d1e4ca9e910c221df8906e41f1b4/README.md#L135-L151)
  keeps local sources in `agents/skills/`, [ignores the generated directory](https://github.com/mitodl/ol-infrastructure/blob/c03ee024e607d1e4ca9e910c221df8906e41f1b4/.gitignore#L25)
  and documents how to restore both external and local skills.
- [Cubeplex](https://github.com/cubeplexai/cubeplex/blob/120666a14a3fe044d73aa8f3c520d23ed6e6d46c/CONTRIBUTING.md#L63-L86)
  commits its own skills directly in `.agents/skills/`. It regenerates external
  skills and their Claude links from the lockfile.
- [Sanity's React Rx](https://github.com/sanity-io/react-rx/blob/a8b3cf05db399696f029199a65106bcb665d1559/skills-lock.json)
  commits both the lockfile and [Matt Pocock's grill-with-docs skill](https://github.com/sanity-io/react-rx/blob/a8b3cf05db399696f029199a65106bcb665d1559/.agents/skills/grill-with-docs/SKILL.md).
  An agent reading that directory can use it immediately after checkout.

## Waymark setup

Waymark commits the [authored skills](../../skills/) and [lockfile](../../skills-lock.json)
and [ignores generated copies and links](../../.gitignore). The
[install script](../../package.json) uses [frozen restore](https://github.com/vercel-labs/skills/blob/v1.12.2/docs/commands.md#skills-install)
to verify content hashes. The lock pins `resolving-merge-conflicts` to the
[revision before removal](https://github.com/mattpocock/skills/tree/153fc1b93de6584562765cdce299324e1ff9e661/skills/engineering/resolving-merge-conflicts).

[Claude Code reads AGENTS.md directly](https://code.claude.com/docs/en/memory#agentsmd)
by default when no project Claude instructions take precedence. See
[contributor setup](../../CONTRIBUTING.md#setup) for migration and update commands.
