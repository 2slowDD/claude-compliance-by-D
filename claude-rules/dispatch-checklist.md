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
| SCOPE | test, tests, test run*, test suite*, jest, vitest, pytest, phpunit, playwright, node --test, npm test, mutation* | [SCOPE | Before any test run, classify the change and run only the tests it can reach; 0 tests selected for a code change is not a pass. |
| BOUND | tier, tiers, full suite, slow tier*, e2e, baseline*, bench*, long run*, mutation replay* | forceExit | Bound every long run (Jest --forceExit inside timeout ≈ 2× expected); judge it from its results artifact, never from the exit code. |
| HEAVY | tier, tiers, full suite, slow tier*, e2e, browser suite*, baseline*, bench*, timing run*, long run* | solo / | Classify heavy runs 🔇 solo / 🔀 shared before starting; no 🔇 run without the controller's go. |
| WIRE | feature flag*, config key*, env var*, environment variable*, schema, wire field*, telemetry | activation path | A flag / config / schema change needs at least one test through the real production activation path, not an injected override. |
| DECIDE | recommend*, option*, approach*, trade-off*, decision*, choose, keep, bail, refuse, exclude, not supported, fallback | End goal | If you choose between approaches or recommend one: name the end goal(s) first; per option say what it delivers on each goal, on a case you counted; safety and security are a gate (pass or fail), delivery is the score; before any keep, refusal or exclusion show the five ladder rungs with their results; if no option meets every goal, say so and name the next design to test; end your report with 'Avenues not taken' and why. |
```

Columns: **id** (a short label), **applies when** (comma-separated keywords or phrases, each matched case-insensitively as a **whole word**; a trailing `*` makes one a prefix, e.g. `bench*`; or `(always)`), **present if** (a token the line itself contains, so a pasted line is recognised), **line** (the text to paste).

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

It reads the table from `~/.claude/CLAUDE.md` on every dispatch — no copy of the lines lives in the hook — and adds one note listing only the missing lines. A prompt that already carries them gets nothing.

The note is not read before the dispatch. Claude Code delivers a non-blocking `PreToolUse` hook's text together with the tool's result, so the controller reads it once the subagent has started (a foreground one: once it has finished). The note says so, and names what is still possible: send a running agent the lines that apply, read a finished agent's report against them, and do not dispatch the same task again only to add them.

If the table cannot be read (the file is missing, the heading was renamed, or no row parses), the hook says that the dispatch was not checked. Any other error exits silently.

## Notes

- Pick specific triggers. Single common words over-match badly under prefix matching ("spec" hits "specific", "plan" hits "planning", "flag" hits "flag it to the operator") — that is why matching is whole-word and the rows use phrases such as `feature flag*` and `implementation plan*`. Some noise remains; The note says "skip any whose trigger matched by accident"; the cost is a line of noise, the benefit is that the lines that matter stop going missing.
- Handovers are different: a fresh main session loads CLAUDE.md itself, so it does not need the table pasted — it needs the rules carried (see the `d-handover` skill).
- Pairs with [test-scope-by-blast-radius](test-scope-by-blast-radius.md) (whose own hook reminds before a test command) and [cross-project-findings](cross-project-findings.md).
