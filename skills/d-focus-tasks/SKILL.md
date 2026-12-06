---
name: d-focus-tasks
description: Session-gated ledger tracking for project task graphs. Invoked by commit/plan/spec/handover triggers and other participating skills. Prompts the operator once per session to choose an active ledger (or opt out), then auto-updates that ledger on subsequent triggers.
---

# d-focus-tasks

Keeps a lightweight project ledger (`master-tasks.md`) so fresh agents can recover current tasks, commits, plans, followups, and handover state without reading the whole repo.

The skill manages a session-level decision — the operator is prompted ONCE per agent session to choose the active ledger or opt out, then subsequent triggers update silently. Multiple parallel workstreams (CU Scanner Railway, global-skill design, etc.) can coexist because each session locks to a single ledger choice and re-prompts only on explicit operator command.

## Triggers

Run this skill after:
- A successful local commit.
- A remote-only commit/push if its SHA is not already logged.
- Every handover, before writing the handover prompt.
- Approval of a plan or spec — **the revision that CLEARS external d-review** — or an architectural change or material followup. Intermediate d-review rounds do NOT write the ledger (the round chain lives in the spec header and the `…-review-rN.md` files). **CLAUDE.md P11 is authoritative** for what counts as approved, what is a material followup, and the mid-chain cases that still write.
- Fresh-agent start when the user points to this skill or ledger.
- Invocation from another participating skill (e.g., `d-handover` without a no-ledger flag).

This skill updates local files only. It does not push, publish, deploy, or open PRs.

## Session-state model

The skill maintains an in-context variable `ledger_session_state`:

- `unset` — initial; no qualifying trigger has fired yet.
- `active(<path>)` — ledger writes go to `<path>` for the rest of the session.
- `off` — ledger writes suppressed for the rest of the session.

### Transitions

| From | Event | To |
|---|---|---|
| `unset` | First qualifying trigger | (prompt — see Session-start prompt) → `active(<path>)` or `off` |
| `active(<path>)` | Qualifying trigger | `active(<path>)` (write update) |
| `off` | Qualifying trigger | `off` (silent, no re-prompt) |
| any | `/d-focus-tasks -no-ledger` (or variants) | `off` |
| any | `/d-focus-tasks` (no args) | (prompt) → `active(<path>)` or `off` |
| any | `/d-focus-tasks <path>` | `active(<path>)` (no prompt) |

### State recovery after compaction or context loss

On every qualifying trigger, BEFORE acting:

1. Read in-context `ledger_session_state`.
2. Scan the conversation backward for the most recent `[focus-tasks-session — …]` anchor line.
3. Reconcile:
   - Both agree → proceed.
   - Anchor present, variable lost (compaction) → re-derive state from anchor.
   - Variable present, anchor lost → **anchor-wins-by-absence**: treat as `unset` and re-prompt.
   - Both absent → state is genuinely `unset`. Prompt.
   - Disagree → anchor wins; update variable.
4. `[focus-tasks-session — ledger deactivated]` counts as `off` for recovery.
5. Most recent anchor wins if multiple exist.

The anchor lines are the load-bearing source of truth; the variable is a cache.

## Session-start prompt

When state is `unset` (per recovery) and a qualifying trigger fires, emit this prompt verbatim:

```
Warning, ledger changes are active!

I'll use this ledger file as default in this session:
<default-path-or-"(none found)">
  top row: "<first ~100 chars of its top active row>"

Options:
1. Accept default
2. Select a different ledger file
3. Create a new ledger file
4. Do NOT use ledger file in this session

Other candidates found this session:
- <path-1> (last modified <date>) — top row: "<first ~100 chars>"
- <path-2> (last modified <date>) — top row: "<first ~100 chars>"
[...or "(none)"]
```

The top-row preview is read from each file when the prompt is built, so the operator picks by what the ledger is about, not by path alone. A file whose top row cannot be found shows `top row: (not found)`.

The operator may respond with `1`, `2`, `3`, `4`, a free-text path (treated as Option 2 with that path), or a bare no-ledger phrase like `no ledger` / `no-ledger` (treated as Option 4 — context disambiguates because the operator is answering this prompt). Bare Enter / empty response also counts as Option 1 (accept default).

### Option 3 follow-up (new-ledger creation)

```
Where should the new ledger live? Suggested:
- <project-root-derived-from-touched-paths>\docs\product-docs\master-tasks.md

Reply with the full path, or a directory (master-tasks.md will be appended).
```

Path resolution:
- **Absolute path**: used as-is.
- **Relative path**: resolved against agent's cwd.
- **Path is a directory**: append `master-tasks.md`.
- **Parent directory missing**: ask `Parent directory <X> does not exist. Create it? (Y/N)`. If N, re-prompt for path.
- **File already exists**: ask `File already exists at <X>. Use existing (1) or pick a different path (2)?`. Option 1 transitions to `active(<X>)` without overwriting.

After confirmation, create the file (if new) and transition to `active(<path>)`.

## Candidate discovery

When proposing a default ledger:

### What counts as a "touched path" this turn

- Files the agent has read, edited, written, or staged in the current turn.
- The work-product artifact path — the SKILL.md being designed, the source file being implemented, the spec being approved. NOT the handover prompt; NOT docs transiently read for context.
- Commit target file paths if the trigger is a commit.

### Walk-up rules

1. For each unique touched path, walk up parent directories until a `master-tasks.md` is found. Record each unique result.
2. Walk up from agent's cwd. Add if not already present.
3. Order unique candidates by last-modified time, newest first. Newest = default.

If the candidate list is empty, default proposal is Option 3 (create new) with no path pre-filled.

NO hardcoded project table inside this skill. Add a new project = drop `master-tasks.md` at its root, confirm at next prompt.

## No-ledger flag grammar

The no-ledger flag is detected ONLY when it appears as a CLI-style argument on a skill/command invocation. This prevents false matches in file paths, doc text, commit messages, or this skill's text itself.

### Recognized forms (invocation args only)

- `-no-ledger`
- `-no ledger`
- `--no-ledger`
- `--no ledger`

### Matching rule

A participating skill inspects ONLY its **invocation arg string** — the text immediately following the skill/command name on the invocation line.

Examples (arg string in brackets):
- `/d-handover -no-ledger prep for fresh agent` → `[-no-ledger prep for fresh agent]` → MATCH
- `/d-handover prep tests/no-ledger-suppression.test.js` → `[prep tests/no-ledger-suppression.test.js]` → NO MATCH
- `D-handover, please skip ledger this time` → free-text invocation → NO MATCH

Regex equivalent (case-insensitive): `(?:^|\s)--?no[-\s]ledger(?:$|\s)` against the arg string ONLY. The skill MUST NOT search the broader user message body, surrounding instructions, file contents, or earlier conversation.

If matched, the participating skill MUST NOT invoke `d-focus-tasks` for that invocation. The flag does NOT change session state — it suppresses one invocation only.

### Operator free-text responses

When the operator is responding to the session-start prompt, bare phrases (`no ledger`, `no-ledger`) ARE interpreted as Option 4. Context disambiguates.

## Anchor lines (chat-visible, load-bearing)

Emit these on transitions:

| Trigger | Anchor line |
|---|---|
| Operator picks Option 1 (accept default) | `[focus-tasks-session — ledger active: <path>]` |
| Operator picks Option 2 (different file) or pastes a free-text path | `[focus-tasks-session — ledger active: <path>]` |
| Operator picks Option 3 (new file) | `[focus-tasks-ledger created — <path>]` then `[focus-tasks-session — ledger active: <path>]` |
| Operator picks Option 4 / no-ledger phrase | `[focus-tasks-session — ledger off]` |
| `/d-focus-tasks -no-ledger` mid-session | `[focus-tasks-session — ledger deactivated]` |
| `/d-focus-tasks <path>` mid-session | `[focus-tasks-session — ledger active: <path>]` |
| Per-update success | `[focus-tasks-ledger updated — <trigger> — <path>]` |
| Per-update on `off` | (silent) |

Emit on their own line, near the top of the response performing the transition. Preserve verbatim in compaction summaries.

## Override-command grammar

| Command | Effect |
|---|---|
| `/d-focus-tasks` | Re-prompt (works from any state) |
| `/d-focus-tasks <path>` | `active(<path>)` no prompt; validates path |
| `/d-focus-tasks -no-ledger` | `off` |
| `/d-focus-tasks -no ledger` | `off` |
| `/d-focus-tasks --no-ledger` | `off` |
| `/d-focus-tasks --no ledger` | `off` |

### Validation-failure for `/d-focus-tasks <path>`

If the path is invalid, unwritable, or parent uncreatable:
- Emit `[focus-tasks — path rejected: <path> — <reason>]`.
- Do NOT change state. Prior state stands.
- Operator can retry.

### Free-text interpretation

Free-text variants are interpreted as override commands ONLY when intent is unambiguous in context:

- "stop using the ledger" (ledger currently active) → unambiguous → `/d-focus-tasks -no-ledger`.
- "deactivate ledger for this task" → unambiguous → same.
- "skip ledger this time" → AMBIGUOUS (one update vs whole session) → ask: `Did you mean (a) skip this one update only, or (b) deactivate the ledger for the rest of the session?`.
- "use the other ledger" → AMBIGUOUS (which?) → trigger session-start re-prompt.

When ambiguous, ask before changing state.

## Subagent inheritance

Each subagent gets its own `ledger_session_state` initialized to `unset`. The parent can pre-set state via tokens in the subagent prompt:

### Token grammar

- **`ledger=<path>`** (equals sign — NOT colon, to avoid collision with Windows `D:\…` paths) → subagent starts in `active(<path>)`, no prompt.
- **Any dashed no-ledger flag** (per Matching rule above) → subagent starts in `off`, no prompt.

`ledger=<path>` uses split-on-first-equals: everything after the first `=` (trimmed) is the path.

Examples:
- `ledger=C:\AI\CU\docs\product-docs\master-tasks.md` → path: `C:\AI\CU\docs\product-docs\master-tasks.md`
- `ledger=/home/user/project/master-tasks.md` → path: `/home/user/project/master-tasks.md`
- `-no-ledger` → state `off`

### Precedence

If the subagent prompt contains BOTH `ledger=<path>` AND a no-ledger token, **no-ledger wins**. State becomes `off`. Rationale: safer default; a stale `ledger=` token in a copy-pasted template should not silently activate a ledger.

### Absence

If neither token is present, the subagent runs the session-start prompt on its first qualifying trigger.

## Cross-project rows (CLAUDE.md P21) — outside the session ledger

P21 pre-authorizes one kind of write to ANOTHER project's ledger: a `FU-FROM-<origin>-<n>-<subject>` row recording findings for that project (`<subject>` = 2–5 lowercase words joined by hyphens that name the set, e.g. `FU-FROM-P4-20-font-preload-miss`; rows filed before 2026-12-06 are `FU-POSSIBLE-IMPROVEMENTS-FROM-<origin>-<n>` and keep their ids; `<n>` counts across both forms; `<origin>` is `PRIME` for a finding from prime's own exploration). That write is **not** a session-ledger event:

- It goes straight to the target project's ledger, whatever this session's state is — `active(<other path>)`, `off`, or `unset`.
- It does **not** change `ledger_session_state`, emit a `[focus-tasks-session — …]` anchor, or trigger the session-start prompt. Never use `/d-focus-tasks <path>` to make that write.
- **Check for an existing row first:** grep the target's live ledger (not its backups) for the finding's `file › symbol`; already filed → cite that id, add nothing. No place in the target project is known → grep for the basis file's name instead.
- It follows P21's own write discipline (backup first — into `ledger-backups/` — one additive row, asserts before the write, re-read just before writing) plus the concurrent-write and backup rules in Update rules below.
- If the target project has a live session (`ListAgents`), send it the finding in one line too (P23). A session named `prime` is live ⇒ send the finding to prime instead (P24); prime writing the row itself skips this.
- Emit `[focus-tasks — cross-project row — <id> — <target path>]` after it.

## Update rules

When state is `active(<path>)` and a trigger fires:

- **Assume another session may be writing the same ledger** — several lanes of one project share one ledger, and other sessions run alongside (CLAUDE.md P23). So:
  - **Re-read the part you will change immediately before writing it** — never write from an earlier read in the session.
  - **A scripted write first asserts that the exact text it replaces is still there** (abort, re-read and redo on a mismatch); it never rewrites the whole file from a stale copy.
  - **After writing, tell any other live session that uses this ledger** (`ListAgents`) in one line what you wrote and where.
- **Backups of any scripted ledger write go into a `ledger-backups/` folder beside the ledger** (created if absent), named `<ledger-file>.bak-<YYYY-MM-DD-HHMM>[-<purpose>]` — never next to the live file, where every grep over the folder would count them as ledger content.
  - **Retention:** keep the 20 newest backups per ledger file. When there are more, list the older ones for the operator; delete only with the operator's go (moving is fine, deleting is not reversible).
  - Never move or delete a backup younger than ~1 h: another session may be mid-write and need it to roll back.
- Deduplicate by full commit SHA first, then linked plan/spec path.
- Local commit: add/update the matching task with date, short SHA, purpose, status, next action.
- Remote-only commit: check the ledger first; add only if no matching SHA exists.
- Handover with no commit: record `commit: none yet`, status `active` / `followup` / `pending decision`; update same row when committed.
- Do not paste long specs. Link paths, summarize in one short purpose sentence.
- **One row per spec/plan, written once at the clearing revision.** Never append a per-round paragraph for an intermediate revision; when the spec clears, update its row once with the final Rev, the round-chain line, and the next action (approval / writing-plans).
- **Preserve historical entries — never delete completed milestones or finished phases.** Old entries remain archived (status-marked) in the same file. The Edit tool's red/green diff visualization on a row being updated or split is normal; no row vanishes from the file as a result of an edit.
- Emit `[focus-tasks-ledger updated — <trigger> — <path>]` on success.

## Locate or Create

Used when bootstrapping a ledger via Option 3 of the session-start prompt. Use the operator-confirmed path. Create the file if it does not exist with a minimal scaffold matching the Ledger Shape below.

## Scope Calibration

Do not undershoot large projects. If the project has multiple repos/plugins, subagents, sub-specs, phase numbers, handover chains, or more than ~20 dated plans/specs, create a fuller ledger rather than a short todo list.

For large projects, include:
- Phase/sub-spec decoder near the top when names overlap.
- Current-work queue with the top active row first.
- Major milestone spine, newest first, bolding foundational stepstones.
- Dedicated section for major subagents/sub-specs/MVP lanes.
- Roadmap section for the current phase family.
- Compact plan/spec register, newest first.
- Dirty/uncommitted state when it affects handover.

Keep lightweight: summarize each row in one sentence, link details. A large-project ledger may be 100-250 lines if that prevents context loss.

## Ledger Shape

A new ledger (Option 3 / Locate or Create) starts in the structure the Read/Write Protocol below reads, so it never needs reorganising later. Expand it via Scope Calibration; small projects may leave sections empty but keep the headings.

```markdown
# <Project> — Master Tasks

> **TOP ACTIVE ROW** — <status · current gate or blocker · single next action · pointers to the register> (2–4 lines)

**Last updated:** <YYYY-MM-DD> — <one line; newest entry only>

## How To Use This Ledger
<the Read order and Write rules from the Read/Write Protocol below, in a few lines>

## Current Work Queue
| Status | Date | Task | Source | Commit | Purpose | Next |
|---|---:|---|---|---|---|---|
| active | 2026-05-12 | Example | `docs/...plan.md` | none yet | One sentence. | Next action. |

## Follow-up Register
| ID | Status | Priority | Trigger / blocks | One-line state |
|---|---|---|---|---|

## Pending Decisions

## Plan / Spec Register (newest first)

## Milestone Spine (newest first)

## Recent Commit Ledger

## Deferred / Canceled

## Superseded Top-Active-Row History (newest first)
```

Rows stay compact: one sentence of purpose, details linked.

## Handover Rule

Every handover must point the fresh agent to the ledger path and mention the current top active row. If you discover uncommitted followups during handover, update the ledger before handing off.

## Ledger Read/Write Protocol (keeping the ledger useful long-term)

The ledger is loaded into context every session and read FIRST by every fresh agent, so its usefulness decays in two predictable ways: (1) the **TOP ACTIVE ROW bloats** into a multi-paragraph blob that buries the current focus; (2) **live state hides in top-row prose** instead of a structured register, so "what is open / what's next" can't be answered by reading a row. Both happened on the CU Scanner project (2026-05-29). Bake these rules into how you write the ledger; mirror them into a `## How To Use This Ledger` section at the top of each ledger you create or maintain.

### Read order (write the ledger so this works for a fresh agent)
1. **TOP ACTIVE ROW** — the single current focus + pointers, ~2-4 lines. Not a changelog.
2. **The active work register** — a structured table of live state + the follow-up graph for the current work family (e.g. "Phase 2b — Status & Follow-up Register"). *This, not top-row prose, is the source of truth for "what is open."*
3. **Current work queue + active/pending decisions** — cross-workstream items + open decisions.
4. **Plan/spec register + milestone spine** — history + where design/plan docs live.
5. **Superseded top-active-row history** (in-file section) and the companion `master-tasks-archive.md` — verbatim prior top rows, on-demand.

### Write rules
- **Never delete or lose content.** To supersede the top row, MOVE its full text verbatim into a `## Superseded Top-Active-Row History` section (newest first), THEN replace the top with the new state. No row may vanish. (Reinforces the "Preserve historical entries" rule in Update rules above.)
- **Keep the TOP ACTIVE ROW to ~2-4 lines** — status + current gate/blocker + single next action + pointers to the structured sections. Detail belongs in the register and in evidence/ANALYSIS files, NOT the top row. If the top row exceeds a short paragraph, trim it (move the detail down) before adding more.
- **Put structured state in a register, not top-row prose.** If "what is the next follow-up?" cannot be answered by reading a register row, the register is under-populated — fix the register; do not answer from prose or from memory. Populate the register from the authoritative design/spec doc's follow-up section, not from recollection.
- **Verify before writing a fact.** Status claims (shipped / commit SHA / AC-pass / metric numbers) must trace to real tool output (git, a printed parse) — NOT memory. Memory and prior notes lag reality: multiple "open" follow-ups were found already-shipped. Never write a number you have not seen in actual tool output; if a parse returns empty, STOP and fix the parse rather than backfilling plausible values.
- **Mark stale-but-kept entries** rather than deleting: when a row turns out shipped/closed/wrong, update its status in place (and link the correcting commit/evidence), preserving the original text.

### Trim / archive mechanics (when the opening bloats)

The ledger is the first read for every fresh agent and is loaded into context, so an overgrown opening is a recurring context tax. **Trim the opening, not the body.**

**Fires:** on operator request to trim/reduce/lean the ledger opening (or `d-master-ledger-trim`); OR proactively when the live ledger has materially bloated (≈ >50 KB / >1000 lines; the `Last updated` header has become one accreted multi-entry paragraph; the `Previous top active row` stack exceeds ~5 superseded entries) — surface + offer, never trim silently.

**Action — reorganize, NEVER delete.** Move aged opening blocks into the in-file `## Superseded Top-Active-Row History`, or for older generations into a companion `master-tasks-archive.md` (created if absent), newest-first, verbatim, under labeled sections:
- `Last updated` history — keep ONLY the newest entry in the live file; move the chained `Earlier…/Prior…` tail.
- The stacked `Previous top active row` entries + `HISTORICAL` notes in the opening.
- The `Archived milestone progression` section + other already-historical opening blocks.

Live file keeps: title, `TOP ACTIVE ROW` banner, lean (newest-only) `Last updated`, orientation lines, the CURRENT top active row, and the entire working body (How-To-Read, Current Work Queue, registers, Recent Commit Ledger). Wire a `📁 Archive:` forward-pointer in the live file and a back-pointer in the archive.

**Mechanism — back up first.** Product-docs ledger trees are often NOT git-tracked, so a timestamped `.bak` copy is the only safety net; bloated entries are often single physical lines too large to load for Edit/Write, so reading the top row may exceed a read tool's token cap — slice it in a sandbox/script. A scripted transform runs **only after operator OK** (it may override a no-script-write policy and it mutates a load-bearing file), and ALWAYS with: (1) the `.bak` as the first write; (2) abort-before-write conservation asserts — index-coverage (no line dropped), exact split-concat for any intra-line split, each moved block verbatim-in-archive and absent-from-live (guard the empty-string `includes('')` trap), body preserved verbatim; (3) a before/after size report naming what moved.

**Backup name — timestamped, never fixed, in `ledger-backups/`.** `ledger-backups/master-tasks.md.bak-<YYYY-MM-DD-HHMM>-trim` (and the same for the archive if it already exists). A fixed `master-tasks.md.bak` overwrites the previous trim's backup. Keep the backups until the operator confirms the result.

**Concurrent writers — a trim is the largest scripted write a ledger gets.** Other sessions (other lanes of the same project) may write the ledger while the script works:
- **Before the run:** `ListAgents`; message every live session that uses this ledger — "trimming `<path>` now, hold ledger writes until I say DONE" — and say DONE afterwards (P23).
- **Immediately before writing:** re-read the file and assert it is byte-identical to the copy the script transformed (compare a hash). Changed → abort, write nothing, re-run from the fresh copy.

**Script hygiene — two silent-corruption traps:**
- **No `String.replace` with ledger text as the replacement.** In JavaScript, `$&`, `$1`, `$$` … inside a replacement string are substitution patterns, so ledger text containing `$` is silently altered. Build the output by slicing and joining, or pass a replacer function.
- **Keep line endings and encoding as found.** Detect LF vs CRLF and BOM / no BOM on read, and write the same back. Run the conservation asserts on **bytes** after writing (re-read both files), not only on the in-memory lines — a line-based check passes while the newline bytes have changed.

**Do NOT:** delete any content; reorder the working body (trim only the opening / already-historical sections); run the script without the backup + the conservation asserts; treat this as a push event when the ledger sits in an untracked product-docs tree (it is local hygiene — no commit/push unless the ledger lives in a tracked repo).

## Participating skills convention

Any skill that wants to invoke `d-focus-tasks` MUST:

1. Inspect its own invocation arg string (NOT broader text) for the no-ledger flag per the Matching rule above.
2. If the flag is present → do NOT invoke `d-focus-tasks` for that invocation.
3. If the flag is absent → invoke `d-focus-tasks` with an appropriate trigger label.

Currently participating skills:
- `d-handover` — see its SKILL.md "Pre-flight: no-ledger flag check" section.

This list will grow. New skills must follow the same convention.
