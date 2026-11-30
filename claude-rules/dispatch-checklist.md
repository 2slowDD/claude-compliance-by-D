# dispatch-checklist

# Dispatch Checklist — One Table of the Lines Every Subagent Prompt Carries

A CLAUDE.md rule plus a hook for setups where many rules say *"subagents do not read this file, so the dispatch prompt must carry …"*. Each such rule used to state its own line in its own section, so the controller had to remember six to nine scattered sentences at every dispatch — and the rules themselves record that this is "the part that keeps failing".

The fix: **one table** in CLAUDE.md holds every carried line with its trigger, and a non-blocking `PreToolUse` hook reads that table before every Agent / Workflow dispatch and reminds the controller of the applicable lines the prompt is missing.

## The failure it prevents

- **Lines that never reach the subagent.** A test-running implementer without the test-scope line runs the full suite; one without the activation-path line tests only an injected override; one without the cross-project line keeps a finding to itself.
- **Drift between copies.** A line restated in several rules, a hook and a template drifts; one table read at dispatch time cannot.

## The rule (paste into `~/.claude/CLAUDE.md`, then edit the rows to your rules)

```markdown
## Dispatch Checklist — lines every subagent prompt carries (single source)

Subagents do not read this file, so a dispatch prompt (Agent tool, Workflow `agent()`) carries the line of every row whose trigger applies. **This table is the one copy of those lines** — other rules point here. A hook reads this table before every dispatch and reminds the controller of any applicable line the prompt is missing; it never blocks. Keep each cell free of the pipe character (the hook parses the table).

| id | applies when the prompt mentions | present if the prompt contains | line to carry |
|---|---|---|---|
| XPROJ | (always) | For <project> | Report anything relevant to another project — a defect, a security gap or a significant improvement possibility — under a heading 'For <project>', one line each, no exploration. |
| SCOPE | test, jest, tier, suite, mutation, playwright, phpunit, pytest, vitest, node --test, npm run | [SCOPE | Before any test run, classify the change and run only the tests it can reach; 0 tests selected for a code change is not a pass. |
| BOUND | test, jest, tier, suite, mutation, baseline, bench, long run | forceExit | Bound every long run (Jest --forceExit inside timeout ≈ 2× expected); judge it from its results artifact, never from the exit code. |
| HEAVY | tier, suite, integration, e2e, browser, baseline, bench, mutation, long run | solo / | Classify heavy runs 🔇 solo / 🔀 shared before starting; no 🔇 run without the controller's go. |
| WIRE | flag, config, env var, schema, wire field, telemetry | activation path | A flag / config / schema change needs at least one test through the real production activation path, not an injected override. |
```

Columns: **id** (a short label), **applies when** (comma-separated keywords, matched case-insensitively at a word start, or `(always)`), **present if** (a token the line itself contains, so a pasted line is recognised), **line** (the text to paste).

## The hook

Copy [`hooks/dispatch-checklist-reminder.mjs`](../hooks/dispatch-checklist-reminder.mjs) to `~/.claude/hooks/` and add to `hooks.PreToolUse` in `~/.claude/settings.json` (merge with existing entries; adjust the node path):

```json
{
  "matcher": "Agent|Workflow",
  "hooks": [
    { "type": "command", "command": "\"C:/Program Files/nodejs/node.exe\" \"C:/Users/<you>/.claude/hooks/dispatch-checklist-reminder.mjs\"", "timeout": 10 }
  ]
}
```

It reads the table from `~/.claude/CLAUDE.md` on every dispatch — no copy of the lines lives in the hook — and injects one reminder listing only the missing lines. A prompt that already carries them gets nothing. Any error exits silently.

## Notes

- Keyword triggers over-match sometimes ("plan" appears in many prompts). The reminder says "skip any that truly do not apply"; the cost is a line of noise, the benefit is that the lines that matter stop going missing.
- Handovers are different: a fresh main session loads CLAUDE.md itself, so it does not need the table pasted — it needs the rules carried (see the `d-handover` skill).
- Pairs with [test-scope-by-blast-radius](test-scope-by-blast-radius.md) (whose own hook reminds before a test command) and [cross-project-findings](cross-project-findings.md).
