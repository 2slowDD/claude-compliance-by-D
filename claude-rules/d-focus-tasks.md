# Focus Tasks Ledger Rule

A project/global instruction rule that makes agents keep a project ledger (`master-tasks.md`) current **without the operator invoking `d-focus-tasks` by hand**. The rule and the skill split the work:

- **This rule decides WHEN** — it is loaded in every session and lists the events that must update the ledger.
- **The `d-focus-tasks` skill decides HOW** — the once-per-session ledger prompt, anchor lines, overrides, the no-ledger flag grammar, preserving history, backups, concurrent-write guards and cross-project rows.

A skill only loads when something invokes it, and its description alone does not reliably fire on events such as "a commit just succeeded". Without this rule, ledgers get updated only when someone asks.

Use it in project instructions (`AGENTS.md`, `CLAUDE.md`) and global agent instructions, for Codex and Claude Code alike.

## Rule Block

```markdown
## Focus Tasks Ledger

Several events can require updating a project's ledger:
- Successful local commit
- Remote-only commit reconciliation
- Approved plan / spec / architectural change / material followup — for a spec or plan, "approved" = **the revision that CLEARS external review** (`ready-to-plan` / operator go). **Intermediate review rounds (needs-revision → next revision → re-review) do NOT write the ledger** — neither the revising agent nor the reviewer; the chain lives in the spec header and the per-round review files. A handover mid-chain records the current revision once (handover trigger); a round that surfaces a material followup files that followup's row, not the revision.
- Handover prep (before writing a handover prompt)

**"Material followup"** = a followup item that introduces a new spec/plan, materially shifts the project's task graph, or changes its risk profile. Routine cleanup (typo fixes, lint, comment-only changes, single-line obvious fixes that introduce no new test surface) is NOT material.

**When any of these fire, invoke the `d-focus-tasks` skill — automatically.** Do not wait for the operator to invoke it; only the skill's first-time-in-session 4-option ledger prompt is interactive. **This rule decides WHEN; the skill decides HOW** — the session prompt and its anchor lines, overrides (`/d-focus-tasks`, `-no-ledger`, `<path>`), preserving every historical row, backups into `ledger-backups/`, concurrent-write guards, and cross-project rows all live in the skill.

Skills that participate (e.g., `d-handover`) check their own invocation arg string for the no-ledger flag (`-no-ledger` / `--no-ledger`, with or without the hyphen between the words, case-insensitive — the skill's "No-ledger flag grammar" is canonical); when present they MUST NOT invoke `d-focus-tasks` for that invocation. The flag suppresses one invocation only.
```

## Notes

- This rule only updates local project documentation. It does not authorize pushes, deploys, PR creation, or any other remote write.
- Git hooks can help with commits, but they cannot catch handovers or plan approvals, so this instruction rule remains required.
- **Why the rule is short:** it used to restate the skill's behaviour (the prompt, the overrides, the flag matching, the history clause). Those copies drifted — the restated prompt pointed at the wrong option number for "create a new ledger" and called a four-option prompt "3-option". The behaviour now lives only in the skill, which is loaded whenever a ledger write happens.
- **Session gating (v0.11.0+):** before it, every trigger wrote to one hardcoded ledger path, which polluted unrelated ledgers when one session worked across several project trees. The skill now asks once per session which ledger applies (or none).
