# test-scope-by-blast-radius

# Test Scope by Blast Radius — run the tier the change can reach, derive the set, never guess

A CLAUDE.md rule (P20) for every project. It decides **how much of a test suite a change must run**, so that a leaf
change does not burn an hour of in-band browser tests that cannot observe it — and so that a decision change never
hides behind a "touched files" list. It is the complement of the standing lesson *"full suite on return-shape /
decision changes"* (memory `feedback_return_shape_change_needs_full_suite_not_touched_list`, ⚠️4 recurring): that
lesson is about the **fast** tier and stays in force; this rule governs the **slow** tiers.

## The failure it prevents

**Two symmetric failures.**

1. **Over-running.** 2026-11-09, CU Scanner, FU-STYLE-CHANGED-ELEMENT-WEIGHT: three record-only ints added to one
   telemetry row. The plan said "full integration tier" and the executor started all 50 in-band Chromium suites —
   an unknown 60–120 minutes, output buffered, nothing else could run — when a one-line grep showed that exactly
   **9** of the 50 could observe the row at all (by symbol, event name, or a golden fixture holding such rows). The
   operator asked "do you need the full run?"; the honest answer was no. The run was stopped at 35 minutes.
2. **Under-running.** 2026-09-07 → 2026-09-14 (the ⚠️4 lesson): return-shape and decision changes verified on the
   plan's focused lists went red in suites nobody listed — exact-equality pins, golden projections, blanket stubs —
   discovered tasks later, each costing fix rounds and re-reviews.

Both come from the same mistake: **choosing the scope by habit ("full" / "the files I touched") instead of by what
the change can reach.**

## The rule

**1 — Classify the change by blast radius, in writing, before the first test run.**

| class | what changed | fast tier (parallel unit suite, minutes) | slow tiers (in-band integration / real browser / container) |
|---|---|---|---|
| **A — leaf / additive** | record-only telemetry fields, new opt-in result keys, log/comment/doc-only, test-only changes, a new isolated module nothing calls yet | **full** if it runs in ≤ ~10 min, else the derived set (§2) | **derived set only** (§2) |
| **B — shape** | a function's return object, a wire/row schema, a serialized format, an export signature | **full** (⚠️4 lesson) | derived set + every golden/fixture that holds the shape (§2 bare-token grep) |
| **C — decision / behaviour** | a verdict, threshold, predicate, ordering, retry, default | **full** | **full** |
| **D — shared infrastructure** | config, flag, env var, build/Docker, runtime or test harness, shared fixtures/helpers, CI wiring | **full** | **full** |

Borderline → the heavier class. A task that is A at its start and becomes B or C mid-way re-classifies (ratchet up,
never down) and the ledger says so.

**2 — The derived set is a grep, not a recollection.** For classes A and B the slow-tier set is the union of:

- test files that reference the changed **symbols** (function / export names), the changed **event or field
  names**, and the changed **source files** by path;
- **fixtures and goldens** that contain the changed event / field — grep the **bare token** first (a pretty-printed
  golden writes `"event": "x"` with a space; a punctuated pattern reads 0 — memory
  `feedback_grep_pretty_printed_json_bare_token_first`), then the tests that load each such fixture (grep the
  fixture's basename);
- any test whose name or header says it sweeps emitted rows generically (a "byte-identical rows" golden, a schema
  round-trip, a site-map pin).

Cite the commands and the resulting counts in the ledger / plan ("9 of 50 suites: …"). A set you cannot derive —
dynamic dispatch, a generic sweep you cannot bound, a harness you do not understand — means **run the full tier**;
"probably only X" is not a derivation.

**3 — Tiers are named per project, not assumed.** The plan's *Global Constraints* (or the project CLAUDE.md) names
the fast tier command and each slow tier (unit / integration / container / e2e) with its typical duration. A plan
that writes "run the full suite" for a slow tier on a class-A/B change is a plan defect: the executor derives the set
and ledgers a ruling.

**4 — Long runs are observable and single.** Any run expected to exceed ~10 minutes: **one heavy job at a time**;
output **to a log file**, never buffered through a pager/`Select-Object -Last`; a **JSON artifact** (`--json
--outputFile`) and the follow-up chained on the artifact, not the exit code; ETA stated from measured per-suite
times. (Memory `feedback_background_jobs_guaranteed_termination_artifact_completion` for the runner flags.)

**5 — The full fast tier is cheap insurance; the full slow tier is not.** When the fast tier is ≤ ~10 min, run it in
full for every class before the release commit — it is where exact-shape pins live and it is what the ⚠️4 lesson
protects. The slow tiers are scoped by this rule.

**6 — Container / CI tiers mirror the same scope.** Build the image, then run the full fast tier and the **same derived
slow set** inside it — not "everything, in band, because we are in Docker now".

## Worked derivation (the 2026-11-09 case)

```
grep -rlE "style_diff|styleDiffRow|compareLeg|captureStyleFingerprint|weighCollapsed" tests/integration   → 9 files
grep -rl  "style_diff" tests/integration/fixtures tests/fixtures | grep -v '\.html$'                     → 6 goldens
for each golden: grep -rl <basename> tests/integration                                                    → 1 loader (already in the 9)
```

Class A (record-only ints on one row, opt-in keys, parallel in-process map) → fast tier **full** (796 suites, 7.5 min,
green vs baseline), slow tier **the 9** (≈ 15 min) instead of 50 (≈ 60–120 min). Cost if wrong: an integration test
observing the row indirectly — which is exactly what the fixture grep enumerates.

## What this is NOT

- Not permission to skip the fast tier on a shape or decision change — ⚠️4 stands.
- Not "run only the files I touched": the touched-file list is an input to the grep, never the set.
- Not a licence to under-derive: a grep you did not run is a guess, and a guess means the full tier.

## Where it lives

- `~/.claude/CLAUDE.md` → **P20** (the short form, loaded every session, every project).
- Memory: `feedback_test_scope_by_blast_radius_not_full_by_habit`.
- This file is the source; the CLAUDE.md block points here.

## How to install

Add to your global `~/.claude/CLAUDE.md`:

```markdown
## P20 — Test Scope by Blast Radius (ALL projects)

Choose a test run's scope by **what the change can reach**, never by habit ("full") or by "the files I touched". Complements, never replaces, the standing lesson *full suite on return-shape / decision changes* — that lesson governs the **fast** tier; this rule governs the **slow** ones.

1. **Classify before the first run, in writing** (plan task text or ledger): **A** leaf/additive (record-only telemetry, opt-in keys, docs/comments, test-only) · **B** shape (return object, row/wire schema, serialized format) · **C** decision/behaviour (verdict, threshold, predicate, ordering, default) · **D** shared infrastructure (config, flag, env var, build/Docker, harness, shared fixtures). Borderline → heavier class; a task that grows re-classifies upward and says so.
2. **Fast tier** (parallel unit suite, minutes): **full** for B/C/D always, and for A whenever it runs in ≤ ~10 min. It is cheap insurance and where exact-shape pins live.
3. **Slow tiers** (in-band integration / real browser / container / e2e): **C and D → full. A and B → the DERIVED SET**, which is a grep, not a recollection — tests referencing the changed symbols, event/field names or source paths; fixtures/goldens holding the changed event/field (**bare-token grep first** — pretty-printed JSON defeats punctuated patterns) and the tests that load them; any generic "every emitted row" sweep. Cite the commands and counts ("9 of 50 suites"). A set you cannot derive ⇒ run the full tier; "probably only X" is a guess.
4. **Name the tiers per project** in the plan's Global Constraints (command + typical duration). A plan saying "run the full suite" for a slow tier on an A/B change is a plan defect — derive and ledger a ruling.
5. **Long runs (> ~10 min): one heavy job at a time, output to a log file (never buffered through a pager), a JSON artifact, follow-ups chained on the artifact, ETA from measured per-suite times.** Container/CI tiers mirror the same scope (full fast tier + the same derived slow set), not "everything in band because it is Docker".

Full text + worked derivation: `claude-compliance-by-D/claude-rules/test-scope-by-blast-radius.md`. Subagent dispatch prompts and `/d-handover` prompts carry this rule (subagents do not read this file).
```
