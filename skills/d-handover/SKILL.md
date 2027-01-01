---
name: d-handover
description: Use when context is saturated and work must be handed off to a fresh agent. Builds a copy/paste-ready handover prompt with read-first sequence, F-* metrics, hard constraints, do-NOT list, and a specific next action. Updates the project ledger (master-tasks.md) via d-focus-tasks BEFORE emitting the prompt. Use when the operator asks to hand work to a fresh agent or session, or the context window is near full.
---

# d-handover — Fresh-Agent Handover Prompt Builder

Build a copy/paste-ready prompt that boots a fresh agent into saturated-context work without losing F-* framing, hard constraints, must-read sequence, or the specific next action. The skill updates the project ledger (`master-tasks.md`) via a hard sub-step invocation of `d-focus-tasks` BEFORE emitting the prompt, so the fresh agent's first read target reflects the handover.

## Triggers

The skill fires on operator phrasing including:
- "handover", "hand off", "hand this off"
- "fresh agent", "fresh session"
- "context saturated", "context window full"
- "D-handover", "/d-handover"
- "create a handover prompt", "package this for a fresh session"

If the operator pastes a current-state summary and says "package this for a fresh session", use that summary directly instead of asking intake Q2.

## Pre-flight: no-ledger flag check (gates Steps 3, 4, 5, 10)

Before running the Execution Sequence, inspect this skill's invocation arg string — the text immediately after `d-handover` / `D-handover` / `/d-handover` on the invocation line. Do NOT search the broader user message, file contents, or earlier conversation.

Match the case-insensitive regex `(?:^|\s)--?no[-\s]ledger(?:$|\s)` against the arg string. Recognized forms: `-no-ledger`, `-no ledger`, `--no-ledger`, `--no ledger`.

**If matched:** set internal flag `no_ledger=true` for this invocation. **Ledger is entirely out of scope** — no read, no update, no surfacing in the fresh-agent prompt.

- **Skip Step 3** (locate ledger). No candidate discovery, no path resolution.
- **Skip Step 4** (ledger ↔ session topic mismatch). Mismatch check has no purpose when no update is intended; without this skip, an unrelated handover would trigger an unwanted halt-and-ask on the very mismatch condition that justifies using `-no ledger`.
- **Skip Step 5** (d-focus-tasks pre-flight). No `d-focus-tasks` invocation; no pre-flight P11 confirmation line.
- **Skip Step 5.5** (session-discovered FU sweep). No ledger to sweep into; the spawned-FU list is still carried inline in the prompt's `{{PARALLEL_OPEN_FUS}}` slot (operator's responsibility to home them later).
- **Skip Step 10** (final ledger touch). No post-emit P11 line either.
- **In intake Q4** (must-read sequence, Step 7): the ledger-row auto-pre-fill is **omitted**. The operator supplies all must-read entries manually (the prompt still requires ≥1 entry from intake Q4 as before).
- **In Step 9.1** (`{{READ_FIRST_NUMBERED_LIST}}` placeholder): omit the ledger-row-first prefix; the list contains only the operator's Q4 entries.
- **In Step 11 audit footer:**
  - `ledger pre-flight P11 line` → `skipped (no-ledger flag)`
  - `ledger post-emit P11 line` → `skipped (no-ledger flag)`
  - `ledger path` → `skipped (no-ledger flag)`
- All other Execution Sequence steps (1, 2, 6, 7, 8, 9, 11) run normally; the handover prompt is still emitted as in Step 9.3 (the rename block, then the prompt in its single fenced code block) followed by the audit footer.

**If not matched**, proceed normally. `d-focus-tasks` handles the session-state decision per its own rules (it may itself decide to skip if the operator's session is in `off` state).

This clause exists because the operator may need to produce a handover prompt for work that is entirely unrelated to any project ledger. The flag does NOT change `d-focus-tasks` session state — it suppresses one invocation only. See `skills/d-focus-tasks/SKILL.md` "No-ledger flag grammar" section for the canonical matching rule.

## Closing mode (the day ends)

**Fires when** the handover is written on a `DAY END handover` order from the session `prime`, or the invocation carries `--closing`. The operator has named a closing time and is not there to answer: this handover opens no dialog, asks nothing in its text and waits for nobody. All steps run, the ledger included; `no_ledger` stays what the operator's own flag says. Where a step below asks or halts, closing mode does this instead:

| Step that asks or halts | In closing mode |
|---|---|
| 2 project root, profile | the root this session has worked in |
| 3, 4, 5 which ledger, topic mismatch, commit SHA | the ledger this session already uses, else the one the order names, else the project's only one; call `d-focus-tasks` with that path, which asks nothing. The topic differs → a row of its own, no halt. No commit → `none yet`. No ledger, or several and none fits → skip the ledger steps and write an open line |
| 5 `d-focus-tasks` fails | go on without it; the row that is owed stands in the prompt, as an open line |
| 6 priority ladder missing or different from its canon | carry the canon's ladder; none found → leave the line out; either way an open line |
| 7 intake | Step 7.1, without its confirmation: every slot from session state and from what the order says it must carry |
| 8 classifier, slug taken | the classifier's verdict; suffix `-r2` |
| 8.5 docs-debt pre-pass | edit nothing; its candidates become open lines |
| 8.7.2 work still running | (c) state on disk: what runs, where its state is, how to start it again, what the shutdown costs |

An **open line** is `open: <what is not settled> — <what each choice leads to> — <who settles it>`. It goes into the prompt, never to the operator as a question, and never as a guess dressed as a decision. What the session's files or orders already settle is not open.

**The end of the tab:** first `DONE handover` to prime in one line; then one last message that holds the audit footer, the rename block, and as the very last thing the prompt block in full (Step 9.3). A handoff doc never replaces that block.

## Execution Sequence

Run the steps in order. Six are conditionally skippable, and only by an explicit gate (closing mode changes what a step does when it would ask, not which steps run): Steps 3, 4, 5, 5.5 and 10 when the `no_ledger` flag matched (see Pre-flight), and Step 8.5 when no closure signal fires or `--skip-docs-closure` was passed. Nothing else may be skipped. If any step halts (operator-required answer, hard error), do NOT emit the prompt until the halt is resolved.

```
1.   Verify global CLAUDE.md exists               (Step 1 below)
2.   Locate project root + select profile         (Step 2)
3.   Locate ledger                                (Step 3)
4.   Detect ledger ↔ session topic mismatch       (Step 4)
5.   Invoke d-focus-tasks                         (P11 pre-flight; Step 5)
5.5. Session-discovered follow-up sweep           (Step 5.5 — sweep spawned FUs into ledger register)
6.   Auto-detect F-* priority                     (Step 6)
7.   Structured intake                            (Step 7; evaluate the Step 7.1 delegated-intake predicate before Q1)
8.   Classify complexity                          (Step 8 — single post-intake pass)
8.5. Docs-debt closure pre-pass                   (Step 8.5 — fires on closure-signal detection; operator-reviewable)
8.7. Pre-emit state verification + live-work check (Step 8.7 — state facts from tool output only; halt on stranded background work)
9.   Render templates                             (Step 9)
10.  Final ledger touch                           (post-emit, if a new handoff doc was written; Step 10)
11.  Print audit footer                           (Step 11)
```

## Step 1 — Verify global CLAUDE.md exists

Read `{CLAUDE_DIR}\CLAUDE.md` (machine-profile token per Step 2.0 — `{HOME}` resolves anywhere, so this needs no Step-2 ordering). If missing or unreadable, halt with this exact error:

> Global CLAUDE.md not found at <path>; rules are load-bearing for hard-constraint defaults. Resolve path or supply rules explicitly before re-running.

Do NOT emit the prompt or print the audit footer.

## Step 2 — Locate project root + select profile

Resolve `project_root` and `profile_key` together. Both feed Step 3 (ledger location) and Step 7.5 (constraint defaults).

### 2.0 Machine profile (resolve FIRST — the single source of machine-specific roots)

This skill runs on more than one machine (PC ⇄ laptop migrations are a fact of this operator's setup — see `PC-LAP-MIGRATION-LEDGER.md` at `{AI_ROOT}`). No step, table, or prompt in this skill may hardcode a machine-absolute path; they all use the tokens below, resolved at runtime by PROBING, never by assumption:

| Token | Meaning | Resolution (probe, first hit wins) |
|---|---|---|
| `{HOME}` | current user's home dir | the runtime's `~` / `%USERPROFILE%` |
| `{AI_ROOT}` | the AI work-tree root | first existing of `C:\AI`, `D:\AI` (Test-Path). Neither exists → ask the operator once: "Neither C:\AI nor D:\AI exists on this machine. Paste the AI work-tree root." BOTH exist (mid-migration) → prefer the one containing cwd; neither contains cwd → ask. |
| `{CLAUDE_DIR}` | the agent config tree | `{HOME}\.claude` |
| `{COMPLIANCE_REPO}` | the published rules/skills repo clone | `{HOME}\claude-compliance-by-D` (absence is fine — it only gates the `claude-skill-dev` trigger) |

Print the resolved profile on one line (`machine profile: HOME=<…> AI_ROOT=<…>`) before continuing.

**Migration rule:** a new machine means this table RESOLVES differently — it never means editing this skill. If you find yourself remapping paths in this file after a machine change, stop: the fix belongs in this block alone. Literal paths written into a skill survive a machine migration unnoticed — they fail silently on the new machine rather than erroring at the point of the mistake.

### 2.1 Supported roots + resolution table

| `profile_key` | Path-pattern trigger (any one matches) | `project_root` | Notes |
|---|---|---|---|
| `CU` | cwd is `{AI_ROOT}\CU` exactly, or any path under it that is NOT under one of the subroots below | `{AI_ROOT}\CU` | Default for the scanner project. |
| `wpservice-saas` | cwd contains `wpservice-saas` as a path segment | `{AI_ROOT}\CU\AI Assets Scanner\wpservice-saas` (closest ancestor matching the segment) | WP plugin; ledger may be at the CU master location or the subroot. Step 3 multi-ledger scan handles both. |
| `AI-Assets-Scanner` | cwd contains `WP-AI-Assets-Scanner` OR `AI-Assets-Scanner` as a path segment AND NOT `wpservice-saas` | `{AI_ROOT}\CU\AI Assets Scanner\WP-AI-Assets-Scanner` for the `WP-AI-Assets-Scanner` segment (the ACTIVE AAS repo from v1.9.0); `{AI_ROOT}\CU\AI Assets Scanner\AI-Assets-Scanner` for the legacy segment (closest ancestor matching the segment) | WP plugin; same ledger note. From v1.9.0 (operator 2026-09-26) all AAS work is in `WP-AI-Assets-Scanner` + PUBLIC remote `2slowDD/WP-AI-Assets-Scanner`; a cwd in the legacy `AI-Assets-Scanner` (≤ 1.8.9, read-only) should be flagged to the operator, not worked in. |
| `claude-skill-dev` | cwd is under `{CLAUDE_DIR}` or `{COMPLIANCE_REPO}` (skill development sessions) | `<the matching root>` | Step 3 still runs; scan typically finds zero ledgers under this root, so it falls through to "0 ledgers found" → `d-focus-tasks` asks scan-or-blank per its default protocol. |
| `other` | none of the above | operator-supplied | Prompt: "I couldn't identify a known project root from cwd `<cwd>`. Paste the project root path or accept the default `{AI_ROOT}\CU`." |

### 2.2 Resolution flow

1. **Resolve the machine profile (2.0)** and print it.
2. **Operator-supplied path in the invocation** → match against the table; if path falls under a known subroot, use that profile; if not, treat as `other`.
3. **cwd-based match** → walk cwd ancestors against the table top-to-bottom; first match wins.
4. **Session-activity fallback** → if cwd is at `{AI_ROOT}\CU` exactly but recent conversation activity (last ~30 turns) shows edits or file references under one of the subroots, ask: "cwd is at CU root but recent activity references `<subroot>`. Pick profile: (a) CU, (b) `<subroot>`."
5. **Print resolved root + profile** before continuing. Operator can override with a single follow-up.

## Step 3 — Locate ledger

The agent's session may surface multiple working directories, each with its own `master-tasks.md`. Pick the correct one before invoking `d-focus-tasks`.

**Scan paths (in order):**
1. `<project_root>\docs\product-docs\master-tasks.md` (default; usually the only one).
2. The cwd reported by the runtime, plus its ancestors up to depth 2.
3. Each path in the "Additional working directories" block of the agent's startup environment (this comes from the agent's system-prompt environment block — there is no shell/env-var equivalent). If the runtime does not expose this block as data, fall back to paths (1) + (2) only and log `additional-working-dirs: unavailable` in the audit footer.
4. Depth-limited glob (max depth 2) under each path above.

**Resolution logic:**

| Ledgers found | Action |
|---|---|
| 0 | Ask: "no `master-tasks.md` found under `<root>`. Should I scan and create a populated ledger, or start blank?" — pass through to `d-focus-tasks`. |
| 1 | Use it. Print path. |
| ≥2 | Try in order: (a) cwd-ancestor match (the ledger whose folder contains cwd), (b) topic match (see Step 3.1), (c) most recently modified. Score each candidate; if one wins decisively (≥2 of the 3 heuristics), use it and print why. Otherwise show the operator a numbered list with `path`, `last-modified`, and the first 200 chars of the top active row, and ask them to pick. |

Never silently pick among multiple ledgers without showing reasoning.

### Step 3.1 — Topic match (a judgement, stated in one line)

Used by Step 3 (multi-ledger disambiguation) and Step 4 (ledger ↔ session mismatch).

Read the ledger's top active row, and ask: **does it describe the work this session has been doing?** Answer with one of three verdicts and a one-line reason naming what matches or differs (task id, feature, file, branch):

- **match** — the row names this session's work, or work this session is plainly a part of.
- **partial** — related (same project area, neighbouring task) but not clearly this work.
- **no match** — a different piece of work.

Step 3 counts only **match** as a win for heuristic (b); **partial** does not decide. Step 4 halts only on **no match**. Print the verdict and the reason, so the operator can see why.

## Step 4 — Ledger ↔ session topic mismatch

Before invoking `d-focus-tasks`, run the Step 3.1 topic match between the ledger's top active row (full text) and this session's work.

If the verdict is **no match**, halt and ask the operator using this exact prompt text (only the two slots vary):

> The ledger's top active row reads: "<row>". The current session has been working on "<inferred-topic>". Is this current work a sub-thread of the active row, or does the ledger need updating before I write the handover prompt?

Resume after their answer.

## Step 5 — Invoke d-focus-tasks (hard sub-step, P11 pre-flight)

Call `d-focus-tasks` with the current commit/plan/handover state to update `master-tasks.md`.

**Inputs passed:**
- Ledger path resolved in Step 3.
- Current topic + status (active / paused / blocked / handover-prep).
- Current commit SHA — resolved by running `git -C <project_root> log -1 --format=%h` if the project root is a git working tree. If no git tree (e.g. `claude-skill-dev` profile), or `git` fails, ask the operator once: "Pre-flight ledger row needs a commit SHA. Paste short SHA, or answer `none yet` if no commit exists for this work." **Inferred-from-conversation SHA is explicitly rejected** — `d-focus-tasks` deduplicates by SHA; a guessed SHA risks logging the wrong commit.
- Operator-supplied next-action summary.

**Behaviour:**
- If `d-focus-tasks` halts (missing ledger → scan-or-blank question), surface the question to the operator and resume after their answer.
- After success, print this P11 confirmation line on its own line in the same response:

  ```
  [focus-tasks-ledger updated — handover prep — <ledger-path>]
  ```

- If `d-focus-tasks` errors hard (permission, malformed ledger), halt and surface the error. Do not emit the handover prompt.

## Step 5.5 — Task-FU census + session-discovered follow-up sweep (skip when `no_ledger=true`)

The outgoing agent is the only one who knows the follow-ups it spawned this session. If they live only in a spec's "Follow-ups discovered" section, a memory file, or chat, the fresh agent (and every later agent) won't see them in the ledger register — the canonical "what's open" surface. Sweep them into the ledger **register body** (NOT the opening top-row prose) before emitting the prompt.

**This is a CENSUS, not a memory dump.** "The FUs I remember spawning" under-collects — FUs related to the handed-over task live in MANY homes. Enumerate each source explicitly (grep, don't recall) and record which sources you swept:

| FU source | How to sweep it |
|---|---|
| Ledger register rows for this workstream | Grep the register for the task's FU ids / topic keywords |
| Spec follow-up sections (§10-style bundles, "Follow-ups discovered during this task") | Grep the active spec + plan |
| Task/fix-round reports' follow-up + concerns sections | Grep the task workspace's `*-report.md` files |
| In-code markers added this workstream (⚠️/TODO/tripwire comments naming a future decision) | Grep the branch diff for marker idioms |
| Predecessor handoffs' parked / deferred / flip-time lists | The rN-1 doc (already a Step 8.5 candidate) |
| The current conversation (operator "later/parallel" flags, deferred minors, "fix before X" notes) | Session review |

1. **Collect** from every source above. An FU related to the task at hand that appears in NONE of {ledger register, the handover's carried list} after this step is the failure this census exists to prevent.
2. **Dedupe** against the existing register rows by FU id / one-line intent (per the d-focus-tasks dedup discipline). Already-present → leave as-is (do not duplicate).
3. **Write the missing ones** into the register section (the `## *Follow-up Register*` table, or the project's equivalent open-FU section — NOT the `> TOP ACTIVE ROW` opening, NOT `Last updated`). Each new row: id, `⏳ OPEN` + one-line state, priority, trigger/blocks. If the project has no dedicated FU/register section, create one **separate sub-section** (`### Session-discovered follow-ups`) under the active-work area rather than appending to the top-row prose.
4. **This runs through `d-focus-tasks`** (Step 5 already invoked it; this sweep is additional rows under the same ledger write) — preserve history, never delete existing rows.
5. **Carry the same list inline** into the handover — the inline prompt's `{{PARALLEL_OPEN_FUS}}` slot (always), and for load-bearing handovers also the handoff doc's §5.2 `{{DEFERRED_WITH_PICKUP_MOMENTS}}` — so the fresh agent sees them **without** needing to read the full ledger.
6. **Order the carried list the best way FOR THE TASK — the receiving agent's consumption order, never discovery order.** The ordering scheme: (1) items the FIRST ACTION depends on or that gate it; (2) items grouped by pickup moment, in the order the next agent's execution path reaches them (task-queue order → final-review items → flip-time items → housekeeping/parallel); (3) within a group, blocking before cosmetic. Name the scheme used in one line so the fresh agent knows the order is load-bearing, not arbitrary. A flat or chronological FU list forces the fresh agent to re-derive relevance — which is exactly the context the outgoing agent was supposed to transfer.
7. Print one line: `[focus-tasks — FU census: sources swept <list>; swept N into register: <comma id list>; M already present; carried K ordered by <scheme>]` (or `[focus-tasks — FU census: no open FUs]`).

**❌ Do NOT append swept FUs to the `> TOP ACTIVE ROW` / `Last updated` opening prose.** That bloats the opening (the recurring D-Master-Ledger-Trim context tax) AND buries the FUs where the register-reader won't find them. Swept FUs go in the register body table or a dedicated `### Session-discovered follow-ups` sub-section under the active-work area — never the opening.

This step exists because a spec-only follow-up (`FU-…` filed in a spec §9 but never propagated to the ledger) is invisible at the register — the one surface later agents actually read.

## Step 6 — Auto-detect F-* priority

Sources scanned, in order, until one returns a usable F-* priority list:

1. **Memory** — grep `~/.claude/projects/<active-project>/memory/MEMORY.md` and individual memory files for filenames or content matching `*failure_priority*`, `F-SEC`, `F-DEG`, `F-MISS`, `F-COST$`, `F-THRU`, `F-CHECK-EFF`, `F-OVERFIT`, `F-IMPOSSIBLE`. **`<active-project>` derivation:** this slug is the agent runtime's project namespace (the directory name under `~/.claude/projects/` that the runtime derives from the session's startup directory). It is NOT derived from `project_root` — when `profile_key=wpservice-saas` resolves `project_root` to `{AI_ROOT}\CU\AI Assets Scanner\wpservice-saas`, the memory still lives under the agent's startup slug, not under a per-subroot namespace. Read the slug from the runtime, not from `project_root`.
2. **Project CLAUDE.md** — read `<project_root>\CLAUDE.md` if it exists; grep for the same patterns.
3. **Recent specs** — scan `<project_root>\docs\product-docs\04-development\` for the 5 most recently modified files; grep for F-* patterns.

**Freshness check — compare to CANON, never to the calendar.** A memory file holding the F-* ladder is a CACHE of a canonical project doc; its edit date says nothing about whether it is right. *An age-based check fails in both directions: a cache edited recently can still carry a superseded ladder — reading "fresh" exactly when it is wrong — while a correct ladder whose canon never changed trips the alarm on a fixed cadence until readers learn to ignore it.*

1. **Find the canon.** The anchor memory usually names it (e.g. `01-product/success-failure-metrics.md` §2 priority-order line). If it names none, grep `<project_root>\docs\product-docs\` for a line matching `F-SEC.*>.*F-DEG`. No canon found → tag `no-canon` and go to step 4.
2. **Compare.** Extract the ladder from the canon line and from the memory (same regex); normalise by stripping backticks and whitespace. **This is one command — run it, do not deliberate (P16 cheap-check-first).**
3. **Tag the result:**
   - identical → `fresh (matches canon <path>:<line>, canon last updated <date>)`. Render the F-priority line in the prompt as 🟢 with that check cited.
   - different → `MISMATCH`. **HALT before emit**, show both ladders side by side, and ask the operator which is right. Never emit a handover on a ladder that disagrees with its canon; after the ruling, correct the memory file and cite the canon line in it.
4. **`no-canon` fallback (the only case where age is used):** if the memory's date is older than 14 days tag `unverifiable-aged`, render the F-priority line as `⚠️ INHERITED — from <memory path>, no canon doc found to verify against`, and do not block emit.
5. **Never write "consistent with earlier handovers" as support.** Handovers copy their ladder from each other, so agreement between them cannot discriminate a right ladder from a wrong one.

**Fallback:** if no source returns a list, ask:

> I couldn't auto-detect the F-* priority for this project. Paste the priority order (e.g. `F-SEC > F-DEG > F-MISS > F-COST$ > F-THRU > F-CHECK-EFF > F-OVERFIT > F-IMPOSSIBLE`) or skip to omit F-* from the handover.

## Step 7 — Structured intake

### Step 7.1 — Delegated-intake path (evaluate this predicate before Q1)

**Observable predicate:** the operator's handover request delegates the content — phrasing like "ensure the next agent has all the needed details", "you fill in the details", "package everything it needs", or a standing directive given earlier in the session ("do a d-handover after task N"). A pasted state summary (the existing Triggers-section rule) is also delegation for Q2 specifically.

**When the predicate fires:** do NOT ask Q1–Q6 one at a time. Instead:
1. Fill every intake slot from session state — ledger lines, git output, and this session's recorded decisions. Facts still come from canonical sources (Step 8.7 verifies them); delegation changes WHO fills the slots, not where facts come from.
2. Present ONE batched confirmation (AskUserQuestion-style) covering ONLY the genuinely open decisions — typically: complexity-classifier override, first-action choice if ambiguous, and Step 8.5 annotation approvals. Pre-filled slots the operator did not ask about are printed in the emitted prompt itself, which is their review surface.
3. Everything the skill fills must still be VISIBLE and overridable — printed, never silent.

**When it does not fire:** proceed with the sequential intake below unchanged. *This path exists because a delegating request — "do a /d-handover after task 8; ensure the following agent has all the needed details" — collides with six sequential questions whose answers are already in session state.*

Ask one at a time. Multiple-choice where possible. Operator can answer "skip" on any non-mandatory question.

1. **Topic slug** (mandatory) — kebab-case, used in filename + headings.
   - Auto-suggestion: derived from ledger top active row leading phrase.
   - **Collision check:** if `<date>-<slug>-handoff.md` already exists in `<project_root>\docs\product-docs\04-development\`, ask: overwrite / use `-r2` suffix / update in place / pick new slug. Default = `-r2`.
2. **One-paragraph current-state summary** (mandatory) — 1-3 sentences. Do NOT infer; the operator writes this.
3. **First action** (mandatory) — multi-choice, expanded enum + free-text fallback:
   - **Process skills:** `superpowers:brainstorming` / `d-review` / `superpowers:writing-plans` / `superpowers:executing-plans` / `superpowers:systematic-debugging` / `superpowers:verification-before-completion` / `superpowers:requesting-code-review` / `superpowers:subagent-driven-development` / `superpowers:using-git-worktrees`
   - **Project process:** `d-focus-tasks` (when fresh agent's job is to read+confirm ledger first), `d-handover` (chained handover)
   - **Domain skills:** `wp-compliance` (any WP plugin work), `seo-*` (any SEO skill family)
   - **Other (free text):** operator types the next-skill identifier and the action verb separately.

   **Free-text rendering rule:** for "other", ask two follow-ups: (a) what `{{NEXT_SKILL}}` invocation string to put after "Invoke" in the inline prompt (e.g. `myplugin:custom-skill` or literal text `the operator's named playbook X`); (b) what `{{FIRST_ACTION_VERB}}` phrase to put after "and" (e.g. `run the Phase B coverage relaxation review`). Both are required for "other"; do not render the prompt otherwise.
4. **Must-read sequence** (mandatory, ≥1 entry beyond the auto-pre-filled ledger row) — operator lists files in strict order. Top entry auto-pre-filled with the ledger row reference. Suggest candidates from:
   - **Session-referenced spec** — the design doc with the highest mention-count across the last ~30 conversation turns. Fallback if nothing matches: most recently modified file in `<project_root>\docs\product-docs\04-development\`.
   - **Session-referenced plan** — same logic against `tasks/` or `<project>\CU Scanner Railway\...\tasks\` folders.
   - **Recent evidence** — newest folder under `<project_root>\debug-evidence\` and its largest log/memo file.
   - **Project CLAUDE.md** — at the project root if present.

   Validate each path exists; warn next to misses, do NOT block.
5. **Hard constraints to carry** (multi-select, project-aware defaults — see Step 7.5).
6. **Do-NOT list** (multi-line free-form) — gotchas, dead-ends, premature shortcuts.

## Step 7.5 — Project-aware hard-constraint defaults

Keyed off `profile_key` from Step 2 (not on raw path matching). Each profile pre-checks a default set; operator can add/remove from the full menu.

| `profile_key` | Default-checked constraints |
|---|---|
| `CU` | P9; P11; P12 d-assumption; P13 d-test-assumptions; no-Railway-state-changes; HOLD-before-code-execution (chain below the table) |
| `wpservice-saas` | P10 wp-compliance; SFTP-not-Railway deploy (manual); P9; P11; P12 d-assumption; P13 d-test-assumptions |
| `AI-Assets-Scanner` | P10 wp-compliance; P9; P11; P12 d-assumption; P13 d-test-assumptions; cache-bust on JS/CSS enqueue change |
| `claude-skill-dev` | P11 if a project ledger applies; P13 d-test-assumptions (non-trivial skill design); no auto-install of skill without operator YES |
| `other` | No defaults pre-checked; operator picks from full menu |

> **HOLD-before-code-execution chain:** brainstorm → spec → d-review → approval → writing-plans → execution mode chosen by the agent, no operator stop when the spec cleared external d-review (CLAUDE.md P25) → execute → HOLD before push → P9 → push.

### Step 7.5.1 — Carried rules: copied from CLAUDE.md at render time, never from this skill

**Always carried** (every profile, every handover, on top of the profile defaults above — no intake question; the operator can strike one only by name):

| Rule | Why it is carried |
|---|---|
| P12 d-assumption · P13 d-test-assumptions · P16 verify-before-amplify | the fresh agent inherits an approach it did not author — the P13 Phase-1 trigger — and the brief it reads is itself a durable artifact |
| P15 elastic model routing (model-transition markers) | CLAUDE.md P15: handover prompts MUST carry it |
| P19 graded decision rubric | CLAUDE.md P19: carried into every `/d-handover` prompt |
| P20 test scope by blast radius | CLAUDE.md P20: handover prompts carry it |
| P21 cross-project findings | CLAUDE.md P21: every `/d-handover` prompt carries it |
| P22 heavy runs (🔇 solo / 🔀 shared) | CLAUDE.md P22: every `/d-handover` prompt carries it |
| P23 other live agents | CLAUDE.md P23: every `/d-handover` prompt carries it |
| P24 prime orchestrator | CLAUDE.md P24: every `/d-handover` prompt carries it |
| P25 plan execution mode | **only when a spec or a plan is in flight** — the fresh agent chooses subagent-driven or native itself and does not stop to ask |
| P18 SDD progress board | **only when a written plan with numbered tasks is in flight** — CLAUDE.md P18: mid-SDD handover prompts MUST carry it |
| P17 test the production activation path | **only when flag / config / env / schema / telemetry work is in flight** — its failure recurs exactly at handover boundaries |
| "Background Jobs — Guaranteed Termination + Artifact Completion" | **only when test tiers or other long runs are in flight** — the fresh agent will wait on them |
| "Railway Log Retrieval (CU Scanner worker)" + "Railway Host Speed (CU Scanner worker)" | **only for CU worker work** (profile `CU`, or any Railway read / deploy in the work) — CLAUDE.md: "read the recipe before the first pull" |

The Dispatch Checklist is not carried: the fresh agent is a main session, so it loads CLAUDE.md (and the dispatch hook) itself.

**How to render them — this skill holds NO copy of any rule's text.** Copies drift: the paraphrases this step used to hold fell behind CLAUDE.md (P20 was amended and the copy here was not), and handed-over agents followed the stale copy. So at render time:

1. Read each carried rule's current block from `{CLAUDE_DIR}\CLAUDE.md` — by its `## P<n>` heading, or for an un-numbered rule by its quoted heading text (match the heading's start).
2. **Inline prompt** (`{{HARD_CONSTRAINTS_BULLETS}}`): one bullet per rule — `P<n> <name> — <one line, written now from the block just read>`. Where a rule names a sentence that handovers must carry, quote that sentence verbatim (P18 board sentence, P21 "For <project>" line, P22 classification line).
3. **Handoff doc** (`{{HARD_CONSTRAINTS_DETAILED}}`): copy each block **verbatim** from CLAUDE.md, with a header line `copied from CLAUDE.md <date>`.
4. A heading that is missing from CLAUDE.md (renamed / removed rule) → list it in the audit footer as `carried-rules missing: <ids>` and tell the operator; never fill it from memory.

Adding a rule later means adding one row to the table above — nothing else.

**Full menu** (operator picks beyond the profile defaults and the always-carried set): P9 push gate, P10 wp-compliance, P11 ledger, no-Railway-state-changes, HOLD-before-code-execution, HOLD-before-push, P5 elegance, P6 autonomous bug fixing, P8 simplicity-first, cache-bust on JS/CSS enqueue change. Menu rules that are P-numbered render the same way as the carried set (copied from CLAUDE.md at render time).

**Preferences (NOT hard constraints — surface via free-text intake Q6 if relevant)**: env-var additions require justification per CLAUDE.md (preference; not a ban). New env vars ARE allowed if justified; "no new env vars" is NOT a hard rule, and it is deliberately absent from both the defaults and the full menu.

## Step 8 — Classify complexity (load-bearing vs inline-only)

Single post-intake pass — runs after Step 7 completes, so every flag has a fillable input.

A handover is **load-bearing** (writes a `.md` doc in addition to inline prompt) when ≥2 of these flags fire:

| # | Flag | Detection signal | Input source |
|---|---|---|---|
| 1 | F-* trade-off table needed | Operator intake Q2 (state summary) or Q6 (do-NOT list) mentions ≥2 quantified F-* deltas | Intake answers |
| 2 | ≥2 architectural options carried | Operator intake Q2 mentions "Option 2", "Approach A vs B", etc. | Intake answers |
| 3 | Plan paused mid-task | Ledger top row contains "paused", "BLOCKED on", "Tasks X-Y paused" | Ledger (read in Step 3) |
| 4 | Active spec is in needs-revision / blocked-on-context | Intake Q4 includes a path matching `*-design.md`; if sibling review files exist in the same folder, read only the **newest round** (highest `-rN`; for older un-suffixed names, the newest by modification time) and fire the flag when its `**Verdict:**` line reads `needs-revision` or `blocked-on-context` — an earlier round's verdict is superseded. If no design path in must-read, skip (flag does not fire). | Intake Q4 + filesystem |
| 5 | Next action is `brainstorming` | Operator picks brainstorming as first-action skill in Q3 | Intake answers |
| 6 | Sanity-retest / evidence file is load-bearing | Operator's must-read list (Q4) includes a `debug-evidence/*.json` or `*-retest*.md` or `*-handoff*.md` file | Intake Q4 |

Print the classifier result + which flags fired, so the operator can override (`force load-bearing` / `force inline-only`).

## Step 8.5 — Docs-debt closure pre-pass

**Goal**: detect and remediate stale-doc state for any just-closed-or-superseded work-track BEFORE emitting the handover prompt. Fresh agents picking up the new work-track shouldn't be misled by upstream docs (specs / memos / plans / kickoff handoffs) that still reflect a pre-closure state.

Closure events (work-track parking, supersession, rollback, ratification, refutation) leave a trail of related artifacts that need annotation: a spec marked "shipped" when it was just rolled back, a parking memo that still says "parked" when the work has unparked, a kickoff handoff that doesn't yet point at the closure spec. Without this pass, every closure-handover leaves the operator to fix the doc graph by hand.

**Full procedure — read it when the step fires:** `references/docs-debt-prepass.md` (candidate discovery, the four-state staleness classification, the operator-review gate and its response grammar, apply/verify passes, audit-footer shapes, failure modes).

**Fires when** intake Q2 (state-summary) carries a closure signal — `closed` / `superseded` / `rolled back` / `parked` / `unparked` / `obsolete` / `deprecated` / `ratified` / `dropped` / `refuted` / `vindicated` / `Step N of Bundle X` / a completion phrasing such as `Tasks 0–8 ALL COMPLETE` (a work phase finishing IS a closure event). Full signal table in the reference.

If none match → no-op; audit footer reads `docs-closure: skipped (no closure signals in Q2 summary)`.

**Operator overrides** (CLI-style args on d-handover invocation, parsed per the no-ledger flag grammar pattern):
- `--skip-docs-closure` or `-skip-docs-closure` → skip this step regardless of detection
- `--force-docs-closure` or `-force-docs-closure` → run this step even when no signals match

**The step is gated on the operator.** It proposes annotations, prints the numbered candidates list, and waits — it never edits a doc unprompted, never renames a file, never rewrites spec content, never commits, and never touches `master-tasks.md` (that is d-focus-tasks, Step 5). Response grammar and the rest of the procedure: `references/docs-debt-prepass.md`.

Report the outcome in the Step 11 audit footer as
`docs-closure: <annotated>/<total-candidates> (skipped: <count>; up-to-date: <count>; failed: <count>)`,
or `docs-closure: skipped (<reason>)` when the step no-ops or is bypassed.

## Step 8.7 — Pre-emit state verification + live-work check

Runs after intake/classification, immediately before rendering. Two halves, both mandatory (skipping either is the failure mode this step exists to close).

### 8.7.0 Tree identity is FACT 0 — resolve WHICH tree before verifying anything ABOUT it

**Every check in 8.7.1 is a fact about a tree already assumed to be the right one.** Verify them against the wrong checkout and each one comes back true, correctly cited, and useless — the error is upstream of all of them and inherits silently into every downstream decision. So tree identity is resolved and verified FIRST, and it is verified **by content**, never by folder name, "primary"/"main" convention, or the path that happens to be in the previous handover.

**Fires whenever the project has more than one checkout or worktree of the same repo.** Detect, don't assume:

| Fact | Command |
|---|---|
| How many trees exist | `git worktree list` (also look for sibling clones beside the repo root) |
| Which tree is at the target ref | for each: `git -C "<path>" rev-list --left-right --count <target-ref>...HEAD` — `0	0` means identical |
| **Content probe (the load-bearing one)** | `grep -c "<symbol the work depends on>" "<path>/<file>"` and/or `wc -l "<path>/<file>"` — a symbol that MUST exist if this is the right tree |

Write the resolved tree into the handover as an explicit, cited line — path **and** branch **and** HEAD **and** divergence-vs-target **and** the content probe that proves it. Naming a path alone is a claim, not a fact.

**Also name the decoys.** If a differently-named tree looks authoritative (shorter path, the repo's own name doubled, the one the last handover used), say so and say why it is NOT — otherwise the fresh agent rediscovers the trap at their own cost.

*Why a content probe, not a path: every tree fact about the wrong checkout can be correct and first-hand verified — branch, HEAD, local-vs-remote default — and the checkout still be the wrong one. A stale checkout can hold a 159-line, 4-export copy of a module whose default-branch version has 356 lines and 8 exports; an export-surface pin written against it pins a surface that does not exist, and passes while doing it. A repo here has run 40 worktrees across 38 distinct HEADs with exactly ONE at the remote default branch — picking by name is a 1-in-40 shot. **The tell:** many worktrees, plus a brief that names a path without naming a content probe.*

### 8.7.1 State facts come from tool output, not recollection

Every load-bearing state fact that will appear in the prompt or doc is re-verified NOW, by running the command, even if it was verified earlier in the session (P16 — the handover is a durable artifact another agent acts on). **Run 8.7.0 first** — these are all facts *about* the tree it resolves:

| Fact | Command (git tree; adapt per project) |
|---|---|
| HEAD SHA | `git log -1 --format=%h` |
| Commit count vs base | `git rev-list --count <base>..HEAD` |
| Push state | `git ls-remote --heads <remote>` (compare against the base SHA — proves "nothing pushed" rather than asserting it) |
| Tree cleanliness | `git status --short` (name the expected untracked files) |
| Test-gate state | The gate file's current cardinality (e.g. "8 inherited failures") re-read from the gate file itself |

Cite the check beside the fact in the rendered output (the `🟢 re-verified <date>` idiom). **Any fact the outgoing agent did NOT verify first-hand is written `⚠️ INHERITED — from <source>`, never bare.** A handover with a stale HEAD or a wrong "nothing pushed" claim corrupts every downstream decision the fresh agent makes.

### 8.7.2 Live background work check

Enumerate in-flight work the fresh agent cannot see: background shell tasks, running subagents/monitors, suites mid-run (check for live worker processes). Then:

- **Something is running →** halt and ask the operator: (a) wait for completion and fold the result into the handover, (b) close it out now, or (c) document it as **state-on-disk** — file paths, expected completion signal, and how to verify/resume — because agent handles and monitors DIE across sessions; an agent ID in a handover is a dangling pointer. Never emit silently over live work.
- **Nothing running →** record `background-work: none` for the audit footer.

*Why this check exists: an interruption kills live subagent monitors, so work survives only where state was progressively written to disk. A handover emitted mid-flight strands a running implementer invisibly.*

### 8.7.3 Progressive-ledger corollary (one line, load-bearing)

If a handover-critical fact exists ONLY in conversation — not in the ledger, a report file, or git — that is a session-discipline gap to fix by writing it down NOW (Step 5/5.5 already ran; append), not something to reconstruct from memory into the prompt. The handover doc should assemble from durable lines, not from recollection.

## Step 9 — Render templates

Load `templates/inline-prompt.md` and (if Step 8 classified load-bearing) `templates/handoff-doc.md`. Fill placeholders. Write outputs.

### 9.0 Session name and the rename line (every handover)

Every handover names the receiving session, so that `ListAgents`, an orchestrator's board and peer messages find it from its first turn instead of under an automatic name. Build `{{SESSION_NAME}}` = `<project tag> <task name>`:

- **Project tag** — `P<n>`: the operator's number for the project the handed-over work belongs to, as CLAUDE.md lists the projects (the cross-project findings rule names them: Project 1 = `P1`, Project 2 = `P2`, …). Read that list at render time and take the number of the project the handed-over WORK belongs to; the Step 2 root and the ledger are hints only, because several projects can share one root. The work belongs to none of the numbered projects (a skill, a rule, tooling, a one-off) ⇒ no tag: the name is the task name alone.
- **Task name** — 2 to 4 plain words that tell this lane apart from the other sessions of the same project: the lane or the thing being built, not the next step and not a date or an id alone.
- **The same task carried on ⇒ the same name.** This session already has a name of this form (`ListAgents` prints it in its first line) and the handover continues its task ⇒ reuse it unchanged, and print under the rename block: `Close this tab once the new one has answered: two live sessions must not hold one name.` A new task, or an automatic name ⇒ build a new one.
- Run `ListAgents`: the name must not equal the name of another live session (this session's own excepted).
- Letters, digits, spaces and hyphens only. Never `prime`, and never a name that starts with `d-review`.

Examples: `P1 guard addition` · `P3 cache rewrite` · `skill drift check` (no numbered project, so no tag).

The name is emitted in three places:

1. **The rename line** — `/rename {{SESSION_NAME}}` alone in its own one-line fenced block, under the words `Paste this into the new tab first:`, directly above the prompt block (Step 9.3). It is a separate block because a message that begins with a slash command is read as that command, and the rest of the paste may be taken as its argument.
2. **The prompt's first line** (line 1 of `templates/inline-prompt.md`), so the receiving agent knows its name and can check it.
3. **The handoff doc's header** (load-bearing handovers), in the `Receiving session's name` line.

### 9.1 Placeholder semantics (inline-prompt.md)

- `{{LEAD_PARAGRAPH}}`: 1-3 sentences from intake Q2.
- `{{NEXT_SKILL}}`: e.g. `superpowers:brainstorming`, `superpowers:executing-plans`, `d-review`. From intake Q3.
- `{{FIRST_ACTION_VERB}}`: "start the Option 2 brainstorm", "execute Task 11", "review the spec", etc. Built from intake Q3.
- `{{READ_FIRST_NUMBERED_LIST}}`: numbered list, ledger row first (auto-pre-filled), then operator's entries from Q4. Each entry is path + 1-line purpose. **The ledger row (item #1) MUST carry a d-focus-tasks session pre-direction** so the fresh agent does not have to re-decide the ledger on its first trigger: append to that row the literal text `— this is the project ledger; when d-focus-tasks first prompts this session (first commit/plan trigger), select THIS path (session-start Option 1). Read the top active row now.` Rationale: a fresh agent booted from a pasted prompt is a new d-focus-tasks session (`ledger_session_state = unset`) — the parent's locked session state and the subagent `ledger=<path>` inheritance token do NOT flow into a copy-paste prompt, so without this directive the fresh agent re-runs the 3-option session-start prompt blind. **Omit this pre-direction when `no_ledger=true`** (the no-ledger flag path has no ledger row at all).
  - **Ledger-access mechanics (append to the same item #1 row).** Mature ledgers exceed the Read token cap (a full-file Read fails). Tell the fresh agent how to read it AND where its task lives, so it doesn't bounce off the truncation or miss the open-FU register. At render time the outgoing agent: (a) measures the ledger (`wc -l` / byte size) and the line range of the open-FU register / the rows relevant to THIS handover's task (grep the register heading + the task's FU ids); (b) appends the literal text `— ledger is <size>; if a full Read truncates, use Grep or offset/limit Read. Your task's rows: <section name> ~L<start>-<end>; open follow-up register ~L<a>-<b>. Read those ranges.` Fill the real numbers from (a); if the ledger is small enough to Read whole (< ~1.5k lines and no token-cap warning), append instead `— ledger reads whole; read the register section directly.` **Omit when `no_ledger=true`.**
- `{{CARRY_OVER_FRAMING_OR_EMPTY}}`: for load-bearing handovers, a short bullet list summarising the framing (Options carried, F-* trade-offs noted) with a pointer to the `.md` doc for full text. Empty string for inline-only.
- `{{HARD_CONSTRAINTS_BULLETS}}`: bullets from intake Q5 plus the Step 7.5.1 always-carried set, each rendered per Step 7.5.1 (one line written from the CLAUDE.md block read at render time).
- `{{PARALLEL_OPEN_FUS}}` **(REQUIRED — may be `- none` only when the Step 5.5 census found nothing):** the carried follow-up list from Step 5.5, ordered per Step 5.5.6, each item with its pickup moment. On load-bearing handovers this may be the top items plus `full list: handoff §5.2`.
- `{{F_STAR_PRIORITY_INLINE}}`: the priority list itself, e.g. `F-SEC > F-DEG > F-MISS > F-COST$ > F-THRU > F-CHECK-EFF > F-OVERFIT > F-IMPOSSIBLE (source: memory/feedback_cu_scanner_failure_priority_anchor.md)`. If Step 6 returned nothing AND operator skipped, omit the entire `- F-priority: …` bullet line (strip that single line, not the whole hard-constraints section).
- `{{HANDOFF_DOC_REF_PARENTHETICAL_OR_EMPTY}}`: ` (see handoff §5 for full list)` for load-bearing, empty string for inline-only.
- `{{DO_NOT_LIST}}`: bullets from intake Q6.
- `{{KICKOFF_INSTRUCTION}}`: 1-2 sentence kick-off, including which read-first item to start with and whether the first clarifying question is the fresh agent's to pick.
- `{{ENV_PRECONDITIONS}}` **(REQUIRED — may be `- none` only when genuinely none):** the services/containers/tools that must be up before the fresh agent's first substantive command, each as: what to start · the verification command · the expected output · the measured cost of forgetting (e.g. `docker exec cu-redis-sdd redis-cli PING → PONG; Redis down = 20 suites / 153 tests fail spuriously`). Environment failures masquerade as code regressions; the cost line is what makes a fresh agent actually run the check.
- `{{TREE_IDENTITY_VERIFIED}}` **(REQUIRED — never empty; `- single checkout, no worktrees: <path>` is the minimum, and only after `git worktree list` proved it):** the output of Step 8.7.0. For every repo the fresh agent will touch, one row carrying **path · branch · HEAD · divergence vs the target ref · the content probe that proves it** (`grep -c "<symbol>"` / `wc -l`, with the number seen). Then, separately, **the decoys**: any differently-named tree that looks authoritative (shorter path, the repo name doubled, the path the last handover used) with one line on why it is NOT — a stale branch, an old HEAD, a smaller file. Rationale: a path alone is a claim; and unlike every other placeholder here, a wrong value cannot be caught by the other checks, because branch/HEAD/push-state/clean-tree all return TRUE against the wrong checkout. Omitting this is the same class of failure as omitting `{{ENV_PRECONDITIONS}}`, except it fails silently instead of loudly.
- `{{CLOSED_ITEMS_LIST}}` **(REQUIRED — may be `- none` only when the session closed nothing):** every operator ruling, ratification, adjudicated finding, and superseded disposition closed during or before the outgoing session, listed BY NAME as "do NOT re-litigate" entries. This is the highest-leverage context-loss guard the template has: a fresh agent that cannot see a decision was made will re-open it, and re-litigating a closed question costs more than any other handover failure. Pull candidates from the ledger's ruling lines; when a prior handover carried a closed-items list, carry it forward and APPEND this session's closures — closures accumulate, they do not expire.

**Cross-cutting placeholder rules (apply to every slot above):**
- **Provenance marking (P16, from Step 8.7.1):** every load-bearing state fact carries either `🟢` + the check that was run, or `⚠️ INHERITED — from <source>`. Never bare.
- **Pickup-moment tagging:** every deferred, parked, or follow-up item carried in the prompt or doc names WHEN it gets picked up (`at task N` / `at final review` / `at flip time` / `housekeeping`). An untagged deferred item is invisible exactly when it becomes relevant — the r2 handoff's "§4 with pickup moments" structure is the reference implementation.
- **Access mechanics, generalized (extends the ledger-only rule above):** at render time, measure EVERY must-read file (`wc -l` / byte size). Any file that would truncate a full Read gets a "read it like this" note on its entry (Grep / offset-limit ranges / N passes, with the relevant line ranges). Any file with pathological structure (huge single lines, BOM, binary sections) gets that named too. A fresh agent bouncing off a truncated read either misses content silently or burns context re-reading — both are handover failures.
- **Line-number citations:** any `file:line` cite in the prompt or doc carries its anchor quote or a "re-anchor by quoted code" note when the target file is still being modified. Line numbers drift; quotes do not.

### 9.2 Handoff-doc-only placeholders (`templates/handoff-doc.md`)

Load-bearing handovers only. Every slot below must render — the doc is the surface the fresh agent reads when the inline prompt is not enough, so an unfilled slot there costs more than one in the inline prompt. The `_DETAILED` / `_LONG` slots are the expanded twins of their inline counterparts: same source, fuller text, because the doc has no length pressure and is read once rather than scanned.

| Placeholder | Filled with |
|---|---|
| `{{TITLE}}` | `<Topic slug in prose> — handoff` (from intake Q1). |
| `{{DATE}}` | Date authored, `YYYY-MM-DD`. |
| `{{AUTHOR_NOTE}}` | One line naming the outgoing session — what it did, not who it was (e.g. "SDD run, Tasks 0-8"). |
| `{{STATUS_LINE}}` | Current state in one line: what is done, what is in flight, what is blocked. |
| `{{STATE_VERIFICATION_LINE}}` | The Step 8.7.1 commands run + date, one line under the Status header. |
| `{{READ_FIRST_NUMBERED_LIST_LONG}}` | The Q4 must-read sequence with a 1-2 sentence purpose per entry (the inline variant gets one line each). Same order, same ledger-first rule, same access mechanics from §9.1. |
| `{{PICKING_UP_PARAGRAPH}}` | Intake Q2 expanded to a paragraph — what the work is and where it stopped. |
| `{{FIRST_ACTION_PARAGRAPH}}` | Intake Q3 expanded: the skill to invoke, the action, and what "done" looks like for that first action. |
| `{{FRAMING_BODY}}` | The carried framing — options on the table, decisions already made and why, the shape of the problem. This is the slot `{{CARRY_OVER_FRAMING_OR_EMPTY}}` points at from the inline prompt. |
| `{{F_STAR_TRADEOFF_TABLE_OR_EMPTY}}` | The F-\* trade-off table when Step 8 flag 1 fired (≥2 quantified F-\* deltas); empty string otherwise. |
| `{{HARD_CONSTRAINTS_DETAILED}}` | The selected Step 7.5 constraints in full — **the Step 7.5.1 always-carried set, each block copied verbatim from CLAUDE.md at render time**, plus any profile-specific rows the operator kept from the table. The inline prompt carries bullets and defers to CLAUDE.md; the doc carries the text, because a doc is read without CLAUDE.md necessarily open beside it. |
| `{{DO_NOT_LIST_DETAILED}}` | Intake Q6 with the reason attached to each entry — a do-NOT without its reason gets re-litigated. |
| `{{CLOSED_ITEMS_LIST}}` | Same slot and same accumulate-and-append rule as §9.1. |
| `{{DEFERRED_WITH_PICKUP_MOMENTS}}` | The deferred/parked/FU inventory from the Step 5.5 census, every item tagged with its pickup moment per the cross-cutting rule and **ordered per Step 5.5.6 — the receiving agent's consumption order** (may point at the task ledger for the full list, but the pickup-moment STRUCTURE must be visible in the doc — grouped by moment in execution order, not a flat list). |
| `{{KICKOFF_INSTRUCTION_DETAILED}}` | The kickoff expanded: first read, first command, and the first decision the fresh agent owns. |

`{{TREE_IDENTITY_VERIFIED}}` and `{{ENV_PRECONDITIONS}}` appear in both templates and carry the same contract in each (§9.1).

### 9.3 Output writing

- Rename line: `Paste this into the new tab first:` and, under it, `/rename {{SESSION_NAME}}` alone in its own one-line fenced block (Step 9.0). The inline prompt's block follows directly; nothing else stands between the two.
- Inline prompt: emit in a single fenced code block in the chat. No narrative interruptions inside the block.
- Handoff doc (load-bearing only): write to `<project_root>\docs\product-docs\04-development\<YYYY-MM-DD>-<slug>-handoff.md`. Use the native Write tool. Do NOT commit; operator commits.

## Step 10 — Final ledger touch

If Step 9 wrote a load-bearing `.md`, re-invoke `d-focus-tasks` to log the doc path under the current top active row (as `handover: <path>`). Print a second P11 confirmation line:

```
[focus-tasks-ledger updated — handover doc written — <ledger-path>]
```

Inline-only handovers skip this step; the Step 5 pre-flight update already captured the handover-prep event.

## Step 11 — Audit footer (printed outside the fenced copy/paste block)

Exact shape — every field is always present even if value is `none`; order is fixed; one line per field for `grep`-ability:

```
wrote: <doc path or "none">
ledger pre-flight P11 line: [focus-tasks-ledger updated — handover prep — <ledger-path>]
ledger post-emit P11 line: [focus-tasks-ledger updated — handover doc written — <ledger-path>] OR "skipped (inline-only handover)"
complexity: <load-bearing | inline-only> (flags fired: <comma-list or "none">) (operator override: <yes/no>)
docs-closure: <annotated>/<total-candidates> (skipped: <count>; up-to-date: <count>; failed: <count>) OR "skipped (no closure signals)" OR "skipped (operator --skip-docs-closure flag)" OR "force-run (operator --force-docs-closure flag)"
session-FU-sweep: sources swept <list>; swept <N> (<comma id list>); <M> already present; carried <K> ordered by <scheme> OR "none to sweep" OR "skipped (no-ledger flag)"
F-priority source: <path or "operator-supplied" or "none">
F-priority freshness: <fresh (matches canon <path>:<line>) | MISMATCH (halted) | unverifiable-aged (no canon) | n/a>
must-read paths missing: <comma-list or "none">
project root: <path>
profile_key: <CU | wpservice-saas | AI-Assets-Scanner | claude-skill-dev | other>
ledger path: <path>
additional-working-dirs: <available | unavailable>
state-verification: <comma-list of commands run in Step 8.7.1, or "FAILED: <fact> unverifiable">
background-work: <none | documented as state-on-disk: <paths> | waited for <task> | closed out <task>>
intake-mode: <sequential | delegated (predicate: "<matched phrasing>") | closing (order of <time>)>
carried-rules: <comma-list of P-ids copied from CLAUDE.md, with the date read> (missing: <ids or "none">)
session-name: <name> (project tag: <P<n> | none>; <kept from this session | new>)
```

The `ledger pre-flight P11 line` and `ledger post-emit P11 line` fields re-print the literal P11 confirmation lines (not paths only, not references). This means operator and any auditing reader can `grep "focus-tasks-ledger updated"` against either the live chat or the audit footer and find the same string twice for load-bearing handovers, once for inline-only.

The prompt's fenced copy/paste block stays clean so the operator can copy-paste without trimming; the rename line has its own block above it (Step 9.0) and is never part of it.

## Failure Modes + Escape Valves

| Failure | Behaviour |
|---|---|
| `d-focus-tasks` errors hard | Halt before emit; surface error verbatim; do not write prompt or doc. |
| Project root ambiguous | Ask once with detected candidates; respect operator choice. |
| Multiple ledgers found, no decisive heuristic winner | Show numbered list (path + last-modified + top-row preview); operator picks. |
| Ledger row ↔ session topic mismatch | Halt; ask whether ledger needs updating or work is sub-thread; resume after answer. |
| F-* auto-detection finds nothing | Ask operator to paste or skip. |
| F-* ladder in memory ≠ the canon doc's ladder | HALT before emit; show both; operator rules; correct the memory. (Age alone is NOT a failure — see Step 6.) |
| Must-read paths don't exist | Inline warning next to each missing path; do not block emit. |
| Topic-slug collision (existing file) | Ask: overwrite / -r2 / update-in-place / new slug; default `-r2`. |
| Global CLAUDE.md not found at `{CLAUDE_DIR}\CLAUDE.md` | Halt — rules are load-bearing; ask operator for path or to fix. |
| MEMORY.md not found at expected project path | Continue; log in audit footer; F-* falls back to project CLAUDE.md or operator input. |
| Empty conversation context (no current work topic) | Halt; ask operator to paste state summary; no fabrication. |
| Complexity classifier disagrees with operator intent | Print classifier verdict + flags; honour operator override (`force load-bearing` / `force inline-only`). |

## What d-handover does NOT do

- Does not push to remote (P9 stands).
- Does not commit the handoff `.md` (operator commits, keeps human-in-loop).
- Does not invent project state — only carries what the operator types in intake + what auto-detection surfaces from canonical sources (ledger, CLAUDE.md, memory).
- Does not skip `d-focus-tasks`.
- Does not auto-clear the previous session's todo list.
- Does not install the skill itself into `~/.claude/skills/` — that is a separate implementation step gated by operator approval.
- Does not modify `CLAUDE.md` or memory files.
- Does not invoke the next-skill (brainstorming / writing-plans / etc.) on behalf of the fresh agent. That is the fresh agent's first action.

## Acceptance Criteria (self-check before emit)

A successful run produces:

1. An updated ledger with a handover-prep row at the top active task, printed via P11 confirmation line (not applicable when `no_ledger=true`).
2. (Load-bearing only) A `.md` handoff doc at `<root>\docs\product-docs\04-development\<date>-<slug>-handoff.md` matching the `templates/handoff-doc.md` skeleton.
3. An inline copy/paste prompt in a single fenced code block, structured per `templates/inline-prompt.md`, with:
   - Read-first sequence containing ledger row + ≥1 operator-supplied path
   - Hard constraints bullets including F-* priority line (if detected or supplied)
   - **The receiving session's name** (Step 9.0): the `/rename <name>` line in its own one-line fenced block directly above the prompt block, and the same name in the prompt's first line
   - Do-NOT list with ≥1 entry
   - Specific kickoff instruction naming the next-skill invocation
   - **The Step 7.5.1 always-carried rules present**, each written from CLAUDE.md as read at render time (the `carried-rules:` footer line names them) — never from a copy held in this skill or a previous handover
   - **`{{TREE_IDENTITY_VERIFIED}}`, `{{ENV_PRECONDITIONS}}`, `{{CLOSED_ITEMS_LIST}}` and `{{PARALLEL_OPEN_FUS}}` slots rendered** (each may read `- none` only when genuinely empty — an omitted slot is a render failure, not a judgment call). For `{{TREE_IDENTITY_VERIFIED}}` specifically: it names a **content probe with the number seen**, not just a path — a row without a probe does not satisfy this criterion, because it cannot distinguish the right tree from a stale one.
   - **Provenance marks on load-bearing state facts** (🟢 + check, or ⚠️ INHERITED) and **pickup-moment tags on every deferred item** per Step 9.1's cross-cutting rules
4. An audit footer outside the fenced block per Step 11, with every field in Step 11's fixed list populated (including `state-verification`, `background-work`, `intake-mode`).
5. Step 8.7 ran: **8.7.0 resolved tree identity by content BEFORE any state fact was gathered** (`git worktree list` run, the working tree proven by a content probe, decoy trees named); state facts in the emitted output trace to commands run in THIS step (not earlier recollection); and no live background work was silently stranded (halt-and-ask fired if anything was running).
6. No silent decisions: every classifier verdict, ledger pick, and staleness flag is visible to the operator.

7. Step 5.5 census complete: every FU **related to the handed-over task** — from ALL enumerated sources (ledger register, spec FU sections, task reports, in-code markers, predecessor handoffs, chat), not just session-spawned — is either present in the ledger register OR carried in the handover with its pickup moment; **no FU orphans in any source** left invisible to the register-reader. The carried list is **ordered per Step 5.5.6** (the receiving agent's consumption order, scheme named). Verified via the `session-FU-sweep:` audit-footer line, which names the sources swept and the ordering scheme.

**Conditional ACs** (must hold when their precondition fires):

C1. **Multi-ledger disambiguation** — if Step 3 finds ≥2 ledgers and no decisive heuristic winner, print a numbered list (path + last-modified + first-200-chars of top active row) and halt pending operator pick.
C2. **Step 4 mismatch halt format** — when the Step 3.1 topic match is **no match**, print the exact phrasing: `The ledger's top active row reads: "<row>". The current session has been working on "<inferred-topic>". Is this current work a sub-thread of the active row, or does the ledger need updating before I write the handover prompt?` (Verbatim text; only the two `<...>` slots vary.)
C3. **Operator override of classifier** — when operator passes `force load-bearing` or `force inline-only` after the classifier verdict prints, respect the override and log `operator override: yes` in the audit footer field. Without override, the field reads `no`.
C4. **First-action "other (free text)"** — collect both `{{NEXT_SKILL}}` and `{{FIRST_ACTION_VERB}}` before rendering; if either is missing, halt and re-ask rather than rendering with placeholders.
C5. **Global CLAUDE.md missing** — Step 1 halts with the exact error string; audit footer is NOT printed (no emit).
C6. **`additional-working-dirs: unavailable`** — when runtime does not expose the additional-working-directories block, still produce a valid prompt using paths (1) + (2) of Step 3 and log the unavailability in the audit footer.
