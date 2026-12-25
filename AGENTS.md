# AGENTS instructions

## Documentation discovery

Use the local Waymark CLI before exploring or changing the repository:

```sh
pnpm --filter waymark-docs dev show
pnpm --filter waymark-docs dev find --kinds agent-guide --tags agents
```

Choose kinds and tags relevant to the task. Add `--grep '<pattern>'` when metadata
filters alone are too broad.

## Agent skills

### Skills: local & installation

Run `pnpm skills:install` to restore locked skills for Codex and Claude Code.
Edit local skills in `skills/`, then run `pnpm skills:refresh` and review the
`skills-lock.json` diff. The copies in `.agents/skills/` and `.claude/skills/`
are generated.

### Issue tracker

Issues and PRDs are tracked as GitHub issues. See `docs/agents/issue-tracker.md`.

### Triage labels

Triage uses the five default canonical labels. See `docs/agents/triage-labels.md`.

### Domain docs

Domain docs use the single-context layout. See `docs/agents/domain.md`.

### Research docs

Read relevant research in `docs/research/` before investigating a topic. See `docs/agents/research.md`.
