# D-Master-Ledger-Trim Rule

A CLAUDE.md instruction for keeping a project's master task-ledger (`master-tasks.md`, the file maintained by the `d-focus-tasks` skill) **lean at the top** as it accretes history over weeks. The live ledger is the first read for every fresh agent and is loaded into context, so an overgrown opening is a recurring context tax. This rule trims it by **moving aged/superseded content out of the opening** — preserving everything, reorganizing rather than deleting.

## What it does

When the live `master-tasks.md` opening has bloated, the aged and superseded opening blocks move — verbatim, newest first — into the ledger's in-file superseded-history section or, for older generations, a companion `master-tasks-archive.md`. The live file keeps current state plus a pointer to the archive. Nothing is deleted; every character is preserved across the files.

The working body (registers, work queue, commit ledger) is never touched — the rule trims the **opening**, not the body.

## When it fires

- **On operator request** — "trim / reduce / lean the (master) ledger / its opening", "the ledger has grown too big", or an explicit `d-master-ledger-trim` invocation.
- **Proactively** — when the agent observes the live ledger has materially bloated: live file roughly `> 50 KB` or `> ~1000 lines`; the `Last updated` header has become a single accreted multi-entry paragraph; or the `Previous top active row` stack exceeds ~5 superseded entries. Surface the observation + offer to trim; never trim silently.

## The procedure

**One copy only: `skills/d-focus-tasks/SKILL.md` → "Trim / archive mechanics".** It covers what moves and what stays, the operator OK before any scripted write, the timestamped backup, the abort-before-write conservation asserts, the guard against other sessions writing the ledger mid-trim, the script-hygiene traps, the pointers between the files, and the Do-NOT list.

This file deliberately carries no copy of the procedure. An earlier version did, and the two drifted apart (a fixed `.bak` name here vs the skill's timestamped one; a single archive destination here vs the skill's two) — so a reader following this file followed the wrong procedure.

## How to install

1. Install the `d-focus-tasks` skill (it owns the ledger and the procedure).
2. Add this block to your global `~/.claude/CLAUDE.md` (create the file if it doesn't exist):

```markdown
## D-Master-Ledger-Trim

When the live master ledger's opening bloats (≈ >50 KB / >1000 lines, an accreted multi-entry `Last updated`, or >~5 stacked `Previous top active row` entries), surface it and offer a trim — never trim silently, never delete. Procedure, conservation asserts and the scripted-transform rules: the `d-focus-tasks` skill, "Trim / archive mechanics".
```

## Notes

- This is a CLAUDE.md instruction rule, not a Claude Code skill — it lives in your global config, not in `~/.claude/skills/`.
- Companion to the **`d-focus-tasks`** skill/rule: `d-focus-tasks` appends new ledger entries and status-marks aged ones in place; the trim is the periodic hygiene pass that relocates the accumulated history out of the opening. Normal `d-focus-tasks` operation still targets the live `master-tasks.md`; it does not need to read the archive.
- The trim is a point-in-time cleanup — the live `Last updated` line and top-active-row stack will re-accrete over time, so the rule is meant to be re-run when the opening bloats again.
- Most projects keep their ledger in an untracked product-docs tree, so the trim is a local-only restructure (no push). If the ledger is in a git-tracked repo, the normal push gate (`github-push-warning`) still applies.
- Origin: distilled 2026-05-28 from a live trim of a `master-tasks.md` that had grown to ~315 KB / ~95 K tokens (a single 75 K-char `Last updated` line); the verified scripted split reduced the live file ~43 % with zero content loss.
