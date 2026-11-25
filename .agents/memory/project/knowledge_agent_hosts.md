---
name: Agent host wiring for this repository
description: OpenCode is the only agent host; how it finds project skills and roles, and the per-name skill allow list. Claude Code wiring was removed.
metadata:
  type: reference
  modified: 2026-11-26
---

## Confirmed fact

OpenCode is the only agent host configured for this repository. The user
removed the Claude Code wiring on 2026-11-26: there is no `CLAUDE.md`, no
`.claude/skills/` links and no `.claude/` directory.

OpenCode (project `.opencode/opencode.json`):

- `"skills": ["./.agents/skills"]` adds the project skills from
  `.agents/skills/<name>/SKILL.md`; `AGENTS.md` at the root is read as the
  project instruction.
- `policies` with `skill.use` deny `*` followed by an allow per name restricts
  skills to the project skills plus `grill` and `humanizer`. A user-level skill
  installed later stays denied without further changes.
- The reviewer roles in `.agents/agents/` are not registered as OpenCode
  agents; the coordinator passes their paths to a `general` subagent.

## Why

A project skill that is not in the allow list silently fails to load, and
wiring for another host drifts out of date when nobody uses it.

## How to apply

When adding a project skill: create `.agents/skills/<name>/SKILL.md` and allow
it by name in `.opencode/opencode.json`. Verify loading in a fresh OpenCode
session. Do not recreate `CLAUDE.md` or `.claude/` unless the user asks for
Claude Code support again.

Sources: `.opencode/opencode.json`; the user's removal of the Claude Code
skills, 2026-11-26.
