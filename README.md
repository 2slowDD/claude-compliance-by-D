# claude-compliance-by-D

Personal Codex / Claude Code compliance rules and skills for WordPress plugin development, local-first workflows, and safe AI-assisted coding.

Thirty-five tools are included:

| Item | Type | Purpose |
|------|------|---------|
| `skills/wp-compliance` | Claude Code skill | Enforces 41 WordPress security rules + Plugin Check review workflow + PHPCS suppression playbook before any WP coding task |
| `skills/d-review` | Claude Code skill | Staff-engineer review of a spec or design doc — flags gaps, inconsistencies, ambiguity, errors, risks, testability issues, missing acceptance criteria, and places where the spec gives up more of what the product delivers than the evidence requires, ending with a go/no-go verdict |
| `skills/d-security` | Claude Code skill | Generic web-app security checklist — auth, API, DB, infra, code hygiene, plus OWASP Top 10 coverage for XSS, SSRF, IDOR, deserialization, and file upload |
| `skills/d-focus-tasks` | Codex / Claude Code skill | Keeps a lightweight project task ledger current across commits, handovers, plans, specs, and followups |
| `skills/d-handover` | Claude Code skill | Builds a copy/paste-ready handover prompt for a fresh agent — read-first sequence, F-* metrics, hard constraints, do-NOT list, closed-items ledger, environment preconditions, specific next action — with pre-emit tree-identity resolution (the working tree proven by content probe, decoy checkouts named), state verification (P16), a live-background-work halt, a six-source FU census ordered for the receiving task, and ledger updates via `d-focus-tasks` before emitting |
| `skills/d-test-assumptions` | Claude Code skill | Drives assumption-based reasoning to a tested 🟢 CONFIRMED / 🔴 REFUTED verdict before an approach locks in, and quick-tests easily-verifiable code segments against spec after implementation |
| `skills/d-railway-speed` | Claude Code skill | `/d-railway-speed` benches the live Railway worker's host from inside the container (10 s, read-only) and logs it; `/d-railway-speed gate` redeploys the same build until the box is fast — answers "is it the code or the host?" before a scan is read |
| `skills/d-show-host` | Claude Code skill | `/d-show-host` — a table of the Railway worker's current box (deployment, build, CPU model, cores, load, speed, verdict) plus the last three samples; the read-out companion of `d-railway-speed` |
| `skills/d-make-intro` | Claude Code skill | `/d-make-intro` — a narrated explainer video of about 15 to 18 seconds of a project or its architecture, in one fixed house style (voice, speed, colours, fonts, camera, file format), made entirely on your own machine |
| `claude-rules/railway-host-speed.md` | CLAUDE.md rule | Bench the Railway worker's host after every deployment and daily, flag a slow host in the first line of any scan read that shows one, and pre-authorize only same-build redeploys through the `d-railway-speed` gate |
| `claude-rules/d-focus-tasks.md` | AGENTS.md / CLAUDE.md rule | Makes task-ledger updates mandatory without manual skill invocation — the rule lists WHEN (the triggers); the `d-focus-tasks` skill owns HOW |
| `claude-rules/github-push-warning.md` | CLAUDE.md rule | Forces explicit confirmation before any push to your private GitHub repos |
| `claude-rules/deploy-reminder.md` | CLAUDE.md rule | Forces Claude to list deployable files after code changes that need manual server deployment |
| `claude-rules/local-only-default.md` | CLAUDE.md rule | Makes local-only work the default unless remote action is explicitly requested |
| `claude-rules/post-significant-push-audit.md` | CLAUDE.md rule | After a significant remote push: ratifies project docs against what shipped automatically (no question), then a F-CHECK-EFF style improvement-opportunity sweep |
| `claude-rules/f-check-eff.md` | CLAUDE.md rule | Forces Claude to surface any alternative approach that could improve a project failure metric by ≥ 20 % during bigger changes — silent passing is the failure |
| `claude-rules/d-assumption.md` | CLAUDE.md rule | Forces Claude to tag every item in a plan or recommendation as ⚠️ Assumption or 🟢 CONFIRMED, each with a short basis note |
| `claude-rules/d-test-assumptions.md` | CLAUDE.md rule | Makes the `d-test-assumptions` skill auto-fire before locking a non-trivial approach and after implementing a verifiable code segment |
| `claude-rules/d-master-ledger-trim.md` | CLAUDE.md rule | Keeps the master task-ledger (`master-tasks.md`) lean at the top — relocates aged `Last updated` history + superseded top-active-rows into a linked archive via a verified, conservation-checked scripted move (reorganize, never delete) |
| `claude-rules/elastic-model-routing.md` | CLAUDE.md rule | Routes each task to the minimum-sufficient Claude model (frontier / reasoner / worker, resolved live by capability so it survives renames); auto-sizes subagents, nudges the main session, never uses Haiku |
| `claude-rules/verify-before-amplify.md` | CLAUDE.md rule | A 🟢 CONFIRMED tag means *you* ran the check — forbids republishing a source's "verified" as your own. Gates on **propagation into the record**, not on disagreement |
| `claude-rules/graded-decision-rubric.md` | CLAUDE.md rule | Bans the open "how should I proceed?" — on a complex choice Claude ranks the approaches against five ordered criteria (F-\*, goal, new problems, reuse, simplicity) and leads with a 🟢/🔴/🟡-graded recommendation. Never permission to skip asking |
| `claude-rules/test-scope-by-blast-radius.md` | CLAUDE.md rule | Picks a test run's scope by what the change can REACH — classify A leaf / B shape / C decision / D infra; every tier runs only what the change can reach (amended 2026-11-13): fast tier = the computed related set (import graph ∪ file-name grep ∪ child-process tests ∪ guards), full only for D and once before release; slow tiers full only for D, otherwise a grep-DERIVED set (symbols, event names, goldens by bare token) cited with counts; fires before every test run by every agent (a one-line P20 stamp); an empty selection is not a pass; long runs classified solo / shared, one heavy job per session, to a log file + artifact |
| `hooks/p20-test-scope-reminder.mjs` | Claude Code hook | Optional `PreToolUse` hook for the test-scope rule: when a command from any agent (subagents included) looks like a test run, it adds a note to the agent's context. The note arrives with the command's result, so it says the run has happened, what the P20 line is, and that it belongs before the next run; never blocks |
| `claude-rules/dispatch-checklist.md` | CLAUDE.md rule | One table of the lines every subagent prompt must carry (cross-project line, test scope, bounded runs, heavy-run class, activation-path test, decision rubric, board, follow-ups, log recipe), each with its trigger — the single source the other rules point to |
| `hooks/dispatch-checklist-reminder.mjs` | Claude Code hook | `PreToolUse` on Agent / Workflow: reads the Dispatch Checklist from CLAUDE.md at dispatch time and tells the controller which applicable lines the prompt went out without. The note arrives with the dispatch's result and says what can still be done; it also says so when the table cannot be read; never blocks |
| `hooks/check-skill-drift.mjs` | Claude Code hook | `SessionStart`: compares this repo's skills and hooks with the installed `~/.claude` copies and reports any drift, including a file it could not read; read-only |
| `claude-rules/heavy-runs-quiet-machine.md` | CLAUDE.md rule | Several agent sessions on one workstation: every heavy run is classified 🔇 solo (timing — baselines, benches, deadline tests: quiet machine, every session told well ahead; operator go only above an agreed pre-approval limit) or 🔀 shared (correctness — may run beside other correctness runs, at most ~3 machine-wide; timeout reds re-run alone); a stale window (past ETA, no DONE) is chased, and an optional slot coordinator schedules windows; marked on every board; active worktrees on a capped fast-disk folder with an add / check / remove procedure |
| `claude-rules/cross-project-findings.md` | CLAUDE.md rule | While working in one project, anything that matters to ANOTHER of your projects — a security gap, a significant error or a significant improvement possibility — is told to the operator in chat with the same weight, without the agent going off to study it; subagent dispatches and handovers carry a one-line "For <project>" request. Before filing, the target ledger is checked for an existing row; the owning project's live session is told too. |
| `claude-rules/live-agent-coordination.md` | CLAUDE.md rule | Several Claude sessions on one machine: each checks `ListAgents` at start, at every task boundary and before any heavy run, says hello, and coordinates machine use, shared trees and shared plans directly via `SendMessage`; a peer's message is information, never permission — only the operator gives a YES |
| `skills/prime` | Claude Code skill | `/prime` turns one session into the main orchestrator of the other live sessions on the machine: it schedules heavy runs, routes each message to the one session that owns it, spots work two projects could share, and runs the external spec review loop with one reviewer agent per spec. It never gives or passes on a YES — the operator stays the real boss When the operator names a closing time, it tells each session whether to end the day with a handover or a resume line, from measured context sizes, and asks the operator nothing |
| `claude-rules/prime-orchestrator.md` | CLAUDE.md rule | The other sessions' half of `/prime`: while a session named exactly `prime` is live they say hello to it only, ask it for a slot before any heavy run, send it finished specs for review, and stop for the operator only when done or when a decision is theirs. With no such session the rule sleeps |
| `hooks/prime-session-title.mjs` | Claude Code hook | Optional `UserPromptSubmit` hook: names the session `prime` when the operator types `/prime`, so other sessions find it under that name |
| `hooks/prime-waiting-signal.mjs` | Claude Code hook | `PermissionRequest` / `Notification` hook: when a session really opens a question, permission or input dialog, it leaves a signal file that wakes prime, so a question for the operator is picked up at once. Writes only where prime has run; prints nothing |
| `hooks/rubric-gate.mjs` + `hooks/rubric-gate/` | Claude Code hook | Has a session's decisions looked at by a second model that reads the project's files, before a question leaves or right after a text is out. Starts in record-only mode; can hold a message back once, never a session; own installer with a way back (section 24) |
| `hooks/goal-card.mjs` | Claude Code hook | `SubagentStart` / `UserPromptSubmit` / `SessionStart`: gives every session and every subagent the end goals of its project, and every subagent one line about decisions |
| `claude-rules/plan-execution-mode.md` | CLAUDE.md rule | When a plan is written, the agent never asks "subagent-driven or native?": it chooses from what the plan shows (how the tasks depend on each other, how many there are, what a mistake would cost), prints a one-line stamp, and starts. A plan from a reviewed spec starts at once; any other plan keeps the usual check-in. Removes one question, no gate |

---

## 1 — WordPress Compliance Skill

A rigid Claude Code skill based on official WordPress security guidance and Plugin Check requirements. Claude invokes it automatically before writing, editing, or reviewing any WordPress plugin or theme PHP code.

**What it covers:**
- Input validation and context-specific output escaping
- Capability checks + nonce pairing (never one without the other)
- Safe SQL with `$wpdb->prepare()` — including the fragment anti-pattern
- File upload, SSRF, and remote request controls
- Secrets, debug exposure, and uninstall cleanup
- Plugin Check / PHPCS compliance expectations

Each time the skill is applied, Claude outputs a visible confirmation line:
> `[WP Code Compliance applied — 41 rules active]`

The skill is designed to grow: when you find a new issue, ask Claude to append it and it will slot into the right category automatically.

### Install

**Step 1 — Copy the skill file**

```bash
mkdir -p ~/.claude/skills/wp-compliance
cp skills/wp-compliance/SKILL.md ~/.claude/skills/wp-compliance/SKILL.md
```

On Windows (PowerShell):
```powershell
New-Item -ItemType Directory -Force -Path "$env:USERPROFILE\.claude\skills\wp-compliance"
Copy-Item "skills\wp-compliance\SKILL.md" "$env:USERPROFILE\.claude\skills\wp-compliance\SKILL.md"
```

**Step 2 — Add the trigger rule to your global CLAUDE.md**

Open `~/.claude/CLAUDE.md` (create it if it doesn't exist) and add:

```markdown
## WordPress Code Compliance
Before writing, editing, or reviewing any WordPress plugin or theme code (`.php` files in plugin/theme directories, `functions.php`, REST handlers, AJAX handlers, shortcodes), invoke the `wp-compliance` skill.
- This applies in every project directory, not just WP-specific ones
- When the user flags a new security concern during a WP task, append it to `~/.claude/skills/wp-compliance/SKILL.md` under the correct category
```

**Step 3 — Verify**

Start a new Claude Code session and ask it to write any WordPress PHP snippet. You should see the `[WP Code Compliance applied]` banner appear before any code is written.

---

## 2 — D-review Skill

A Claude Code skill that reviews a spec or design doc as a **staff engineer** — pragmatic, rigorous, and honest about what it cannot know. Designed for the common case where the spec under review is one piece of a larger project and Claude has limited context.

**What it covers:**
- **Gaps** — missing requirements, unspecified behaviors, undefined edge cases
- **Inconsistencies** — sections that contradict each other or drift from the architecture
- **Ambiguity** — anything two competent readers would implement differently
- **Errors** — factually wrong, logically impossible, or technically broken claims
- **Improvements / Simplifications** — YAGNI cuts and cleaner alternatives
- **Testability** — requirements that can't be objectively verified
- **Risks / Unknowns** — external deps, perf cliffs, failure modes, security gaps
- **Missing Acceptance Criteria** — "done" not defined for the deliverable

Every run ends with a single verdict: `ready-to-plan`, `needs-revision`, or `blocked-on-context`. The skill writes one review file per round next to the spec (`-review-r1.md`, `-review-r2.md`, …) and prints a short block in chat: verdict, finding counts and the file path. On a re-review it gives every earlier Critical and Major finding a status: Fixed, Still open, or Broken by the fix. Claims about code carry the check behind them.

It does **not** judge scope/decomposition (that is a human call) and it does **not** rewrite the spec — it flags; the author fixes.

### Install

**Step 1 — Copy the skill file**

```bash
mkdir -p ~/.claude/skills/d-review
cp skills/d-review/SKILL.md ~/.claude/skills/d-review/SKILL.md
```

On Windows (PowerShell):
```powershell
New-Item -ItemType Directory -Force -Path "$env:USERPROFILE\.claude\skills\d-review"
Copy-Item "skills\d-review\SKILL.md" "$env:USERPROFILE\.claude\skills\d-review\SKILL.md"
```

**Step 2 — Verify**

Start a new Claude Code session and say *"D-review this spec"* with a file path or pasted spec text. Claude should auto-detect the input, write the review file, and print the severity summary + verdict.

No CLAUDE.md edit required — the skill auto-triggers on phrases like *"review this spec"*, *"check my spec"*, or *"D-review"*.

---

## 3 — D-security Skill

A Claude Code skill that acts as a **generic web-application security checklist** — the non-WordPress counterpart to `wp-compliance`. Auto-triggers when Claude is building, reviewing, or auditing any web app for security.

**How it runs:** WordPress code goes to `wp-compliance` first; every item is marked ✅ pass (with evidence — `file:line` or command output) / ❌ fail / N/A (why) / ⚠️ not checked, ending in a report of fails and unchecked items.

**What it covers (66 checks across 7 categories):**
- **Authentication** — Argon2id hashing at current OWASP minimums (scrypt / bcrypt / PBKDF2 fallbacks), JWT hygiene, token expiry/rotation, rate limits, lockout, server-side logout, reset tokens, MFA for admins
- **Sessions, cookies & CSRF** — `HttpOnly` / `Secure` / `SameSite` cookies, CSRF tokens or origin checks, session-ID regeneration
- **API Security** — auth on every route, authorization, schema-validated input, safe responses and errors, rate limiting, CORS, HTTPS, webhook signatures, no open redirects, bound values in printed URL args
- **Database** — parameterized queries, least-privilege DB user, private network, tested backups, encryption at rest
- **Infrastructure** — secrets out of source, `.env` not in git history, TLS, security headers, non-root server, port hygiene
- **Code** — no secrets in logs, the project's dependency audit clean, no hardcoded credentials, secret scanning
- **OWASP Top 10 common gaps** — IDOR (broken access control), XSS (context-aware escaping + CSP), deserialization/supply-chain (unsafe deserializers, lockfile integrity), SSRF (private-range blocking, DNS rebinding, scheme allowlist), and File Upload (magic-byte type check, sanitized filenames, re-encoded images)

### Install

**Step 1 — Copy the skill file**

```bash
mkdir -p ~/.claude/skills/d-security
cp skills/d-security/SKILL.md ~/.claude/skills/d-security/SKILL.md
```

On Windows (PowerShell):
```powershell
New-Item -ItemType Directory -Force -Path "$env:USERPROFILE\.claude\skills\d-security"
Copy-Item "skills\d-security\SKILL.md" "$env:USERPROFILE\.claude\skills\d-security\SKILL.md"
```

**Step 2 — Verify**

Start a new Claude Code session and ask Claude to build or review any web-app feature that touches auth, an API route, file uploads, or outbound HTTP. The skill should auto-trigger from its `description:` field.

No CLAUDE.md edit required (but you can add one if you want a hard trigger like `wp-compliance` has).

---

## 4 — Focus Tasks Ledger Skill

A portable Codex / Claude Code skill for maintaining `docs/product-docs/master-tasks.md` as the current project ledger across commits, handovers, plans, specs, architecture changes, and followups.

Use it when fresh agents need project bearings, after successful local commits, during remote-only commit reconciliation, after approved plans/specs (the revision that CLEARS external d-review — intermediate fold rounds do not write) / architecture changes, and before handovers.

**Session gating (v0.11.0):** the first qualifying trigger in any agent session emits a 4-option prompt (accept the default / select a different ledger / create new / no ledger this session), with a top-row preview of each candidate ledger. The operator's choice is anchored in chat for the rest of the session; subsequent triggers update silently. Every write re-reads the ledger first and tells other live sessions on the same ledger what changed; cross-project finding rows go to the other project's ledger without changing the session's choice. Backups of scripted ledger writes go into a `ledger-backups/` folder beside the ledger (20 newest kept; older ones deleted only with the operator's go), so searches over the ledger folder never count them as ledger content. Multiple parallel projects coexist because each session locks to one ledger choice. Mid-session overrides: `/d-focus-tasks -no-ledger` (deactivate), `/d-focus-tasks` (re-prompt), `/d-focus-tasks <path>` (switch). Participating skills (e.g., `d-handover`) can suppress one invocation via a `-no-ledger` flag on their own command line. The flag is CLI-arg-only matched (regex `(?:^|\s)--?no[-\s]ledger(?:$|\s)` against the invocation arg string), so file paths like `tests/no-ledger-helpers.test.js` cannot accidentally trigger suppression.

### Install

Copy the skill into each agent you use:

```powershell
New-Item -ItemType Directory -Force -Path "$env:USERPROFILE\.codex\skills\d-focus-tasks"
Copy-Item "skills\d-focus-tasks\SKILL.md" "$env:USERPROFILE\.codex\skills\d-focus-tasks\SKILL.md"

New-Item -ItemType Directory -Force -Path "$env:USERPROFILE\.claude\skills\d-focus-tasks"
Copy-Item "skills\d-focus-tasks\SKILL.md" "$env:USERPROFILE\.claude\skills\d-focus-tasks\SKILL.md"
```

Then add the rule block from [`claude-rules/d-focus-tasks.md`](claude-rules/d-focus-tasks.md) to project/global instructions so agents update the ledger automatically after commits and before handovers.

---

## 5 — D-handover Skill

A Claude Code skill that packages a saturated-context session into a copy/paste-ready prompt for a fresh agent. The skill walks an 11-step execution sequence: verify global CLAUDE.md → resolve project root and constraint profile → locate the project ledger (handles multi-ledger disambiguation) → detect ledger/session topic mismatch → invoke `d-focus-tasks` to update the ledger BEFORE emitting → auto-detect F-* priority from memory/CLAUDE.md/specs → structured intake → classify complexity (load-bearing doc vs inline-only) → render templates → final ledger touch → print a greppable audit footer.

**What it produces:**
- An inline copy/paste prompt in a single fenced code block (read-first sequence, hard constraints, F-* priority line, do-NOT list, specific kickoff instruction with the next-skill invocation). The carried rules are copied from your CLAUDE.md when the handover is written, so the prompt never carries a stale copy; it also tells the fresh agent to check for other live sessions and lists the open follow-ups in the order it will reach them.
- A one-line `/rename <name>` block above the prompt that names the receiving session `P<n> <task>` (the tag is left out when the work belongs to no numbered project), so other sessions find it from its first turn.
- For load-bearing handovers (architectural pivots, paused plans, F-* trade-off tables), also writes a `<date>-<slug>-handoff.md` document under `docs/product-docs/04-development/` that the inline prompt points at.
- A two-line P11 confirmation strip (`[focus-tasks-ledger updated — handover prep — <path>]`) so the operator can verify the ledger update fired without grepping diffs.

**Halts before emit:** global CLAUDE.md missing, ledger ↔ session topic mismatch, live background work, and — since v0.12 — the F-\* ladder in memory disagreeing with its canon doc (Step 6 compares them; it never emits a handover on a ladder its canon contradicts).

**What it does NOT do:** push to remote (P9 stands), commit the handoff doc (operator commits), invent project state, skip `d-focus-tasks` (unless the `-no-ledger` flag is set — see below), or invoke the next-skill on the fresh agent's behalf.

Composes with `d-focus-tasks` (hard sub-step) and the `github-push-warning` rule (P9 gate applies if the fresh agent's next action will eventually push).

**Closing mode:** `/d-handover --closing`, or a `DAY END handover` order from the prime session, writes the handover without asking anything: what is not settled becomes an open line in the prompt, running work is written down as state on disk, and the prompt block stands last in the tab.

### Suppressing the ledger for one handover — `-no-ledger` flag

Invoke as `/d-handover -no-ledger ...` (or `/d-handover -no ledger ...`, `--no-ledger`, `--no ledger` — all case-insensitive). The flag suppresses the **entire ledger interaction** for that single invocation:

- Steps 3 (locate ledger), 4 (ledger/session mismatch check), 5 (`d-focus-tasks` pre-flight), 5.5 (FU census) and 10 (final ledger touch) all skip.
- The ledger top row is omitted from the auto-pre-filled must-read list (intake Q4 / placeholder `{{READ_FIRST_NUMBERED_LIST}}`).
- The Step 11 audit footer reads `skipped (no-ledger flag)` for both ledger P11 line fields and the `ledger path` field.
- The handover prompt is still emitted normally in its single fenced code block.

Use this when the work being handed off is unrelated to any project ledger — e.g. a global-skill design session that touches files only under `~/.claude/skills/`, when the active project ledger lives in a different project tree. The flag is matched against the d-handover invocation arg string ONLY (CLI-arg-only matching per the `d-focus-tasks` no-ledger grammar — it will NOT trigger on file paths like `tests/no-ledger-helpers.test.js` in the conversation). The flag suppresses one invocation only — it does NOT change `d-focus-tasks` session state.

### Install

**Step 1 — Copy the skill files**

```bash
mkdir -p ~/.claude/skills/d-handover/templates ~/.claude/skills/d-handover/references
cp skills/d-handover/SKILL.md ~/.claude/skills/d-handover/SKILL.md
cp skills/d-handover/templates/inline-prompt.md ~/.claude/skills/d-handover/templates/inline-prompt.md
cp skills/d-handover/templates/handoff-doc.md ~/.claude/skills/d-handover/templates/handoff-doc.md
cp skills/d-handover/references/docs-debt-prepass.md ~/.claude/skills/d-handover/references/docs-debt-prepass.md
```

On Windows (PowerShell):
```powershell
New-Item -ItemType Directory -Force -Path "$env:USERPROFILE\.claude\skills\d-handover\templates"
New-Item -ItemType Directory -Force -Path "$env:USERPROFILE\.claude\skills\d-handover\references"
Copy-Item "skills\d-handover\SKILL.md" "$env:USERPROFILE\.claude\skills\d-handover\SKILL.md"
Copy-Item "skills\d-handover\templates\inline-prompt.md" "$env:USERPROFILE\.claude\skills\d-handover\templates\inline-prompt.md"
Copy-Item "skills\d-handover\templates\handoff-doc.md" "$env:USERPROFILE\.claude\skills\d-handover\templates\handoff-doc.md"
Copy-Item "skills\d-handover\references\docs-debt-prepass.md" "$env:USERPROFILE\.claude\skills\d-handover\references\docs-debt-prepass.md"
```

**Step 2 — Verify**

Start a new Claude Code session inside a project with a `docs/product-docs/master-tasks.md` ledger and say *"D-handover"* (or *"hand this off to a fresh agent"*). Claude should walk the 11-step sequence, invoke `d-focus-tasks` to update the ledger (with a visible `[focus-tasks-ledger updated — handover prep — <path>]` line), ask the structured-intake questions, classify complexity, and emit the inline copy/paste prompt in a single fenced code block followed by an audit footer outside the block.

No CLAUDE.md edit required — the skill auto-triggers from its `description:` field. The skill REQUIRES `d-focus-tasks` to be installed and invocable (Step 5 of the execution sequence is a hard sub-step).

---

## 6 — GitHub Push Warning Rule

A CLAUDE.md instruction that stops Claude before any push to your private GitHub repository in three steps: (1) verifies the remote default branch via `git ls-remote --heads`, (2) **closes doc-debt itself, without asking: it decides whether the README/CHANGELOG/plan/spec debt is important, writes the edits and commits them so they ship in the same push as the work** (significant pushes only — trivial pushes, and debt that is already documented or unimportant, skip with one line), then (3) requires explicit "YES" confirmation — the doc edits are shown in that same message, so the one YES covers them. Composes with the Post-Significant-Push Audit (§9): its Step 1 closes any debt the pre-push step could not.

See [`claude-rules/github-push-warning.md`](claude-rules/github-push-warning.md) for the full rule text and install instructions.

### Quick install

Open `~/.claude/CLAUDE.md` and add the block from `claude-rules/github-push-warning.md`, replacing `YOURNAME` with your GitHub username.

---

## 7 — Deploy Reminder Rule

A CLAUDE.md instruction that forces Claude to list every file needing manual server deployment at the end of any response that changes deployable code. It omits the deploy section entirely for local-only artifacts with no server target.

See [`claude-rules/deploy-reminder.md`](claude-rules/deploy-reminder.md) for the full rule text and install instructions.

### Quick install

Open `~/.claude/CLAUDE.md` and add the block from `claude-rules/deploy-reminder.md`, adjusting the server name and plugin path to match your setup.

---

## 8 — Local-Only Default Rule

A CLAUDE.md instruction that makes local work the default and blocks remote writes unless the user explicitly requests them in the current session.

See [`claude-rules/local-only-default.md`](claude-rules/local-only-default.md) for the full rule text and install instructions.

### Quick install

Open `~/.claude/CLAUDE.md` and add the block from `claude-rules/local-only-default.md`.

---

## 9 — Post-Significant-Push Audit Rule

A CLAUDE.md instruction that fires **after** any successful remote push. On **every** push it opens with a Step 0 plain summary: what was pushed, how it helps the project (measured vs expected), and which URLs / checks to scan or test, with scan URLs given one per line in a pasteable block. On a significant change two steps follow: (1) Claude ratifies project docs/plans against what was just shipped **by itself, with no y/n question** — it closes any debt the pre-push step skipped, records what only becomes true after the push, and prints one `[post-push docs: …]` line; then (2) a `F-CHECK-EFF`-style sweep for improvement opportunities (efficiency / security / gap-fill) of estimated ≥ 20 % gain that the work surfaced but did not act on. Found items are offered as next-todo follow-ups.

Composes with rule 6 (pre-push warning): pre-push gates the push itself, post-push audit forces the doc-debt + improvement check immediately after. Shares its threshold with rule 10 (`f-check-eff`).

See [`claude-rules/post-significant-push-audit.md`](claude-rules/post-significant-push-audit.md) for the full rule text and install instructions.

### Quick install

Open `~/.claude/CLAUDE.md` and add the block from `claude-rules/post-significant-push-audit.md`.

---

## 10 — F-CHECK-EFF — Improvement Opportunity Surfacing

A CLAUDE.md instruction that applies to **every project**. When Claude is executing a **bigger change** — new phases, sub-specs, multi-file refactors / subsystem rewrites, planned tasks, or reviews of those — it must surface any alternative approach that could improve a project failure metric (efficiency / cost / throughput / miss-rate / security / gap-fill) by an estimated **≥ 20 %**. Shipping the original without flagging the alternative is the failure, regardless of whether the alternative ends up bundled or deferred.

Two shapes: **in-scope detour** (≥ 20 % on the current task's primary metric → pause, surface, ask whether to bundle — with a graded recommendation, never an open question) and **out-of-scope flag** (≥ 20 % on a different metric → append to the plan's "Follow-ups discovered during this task" or defer to a future spec). A gain for **another** project goes the cross-project-findings way instead. Estimates are tagged ⚠️ with their basis unless measured. Does not fire on single-line fixes, version bumps, single-file isolated patches, single-paragraph doc edits, or mechanical chores. Borderline → run anyway.

Composes with rule 9 (post-significant-push audit): both use the same ≥ 20 % threshold. Rule 10 fires *during* a bigger change; rule 9 fires *after* the push.

See [`claude-rules/f-check-eff.md`](claude-rules/f-check-eff.md) for the full rule text and install instructions.

### Quick install

Open `~/.claude/CLAUDE.md` and add the block from `claude-rules/f-check-eff.md`.

### How rules 9 and 10 compose

The two rules are temporally complementary — different attachment points in the workflow, same threshold and same metric. Install both for full coverage; installing only one leaves a gap.

| | **Rule 10 — F-CHECK-EFF** | **Rule 9 — Post-Significant-Push Audit** |
|---|---|---|
| **When it fires** | *During* a bigger change — at plan / design / recommendation / PR-review time, **before** shipping | *After* any remote push completes (Step 0 summary); Steps 1–2 only after a significant one |
| **Trigger surface** | Authoring a plan, brainstorm spec, design doc, multi-file refactor; reviews of bigger changes | `git push`, `git push --force`, `gh pr create` returning success |
| **What it does** | Surfaces ≥ 20 % alternative approaches as you build. Two shapes: in-scope detour (ask: bundle?) or out-of-scope flag (file as follow-up) | **Step 0** plain push summary (what shipped, benefit, what to scan / test) on every push, then a two-step audit: (1) **automatic doc ratification** — project docs checked against what was just shipped, no question; (2) **≥ 20 % improvement-opportunity sweep** on the just-pushed change set |
| **Role** | Forward-looking discipline — catch the better alternative early, before sunk-cost makes the switch harder | Backwards-looking review — backstop if rule 10 missed something, plus the only mechanism that closes documentation debt after a push |
| **Threshold** | ≥ 20 % gain | ≥ 20 % gain (synced) |
| **P9 ↔ Rule 9 doc-debt composition** (2026-05-18; automatic since 2026-12-06) | — | **P9 Step 2 closes doc-debt pre-push** for `2slowDD/*`-style remotes (significant pushes only), deciding and writing the edits itself. **Rule 9 Step 1 is the backward-link**: it closes any `[doc-debt: skipped — ...]` debt P9 Step 2 left in this session, without a question. For non-`2slowDD`-style remotes (where P9 doesn't apply), rule 9 Step 1 is the primary closure path. See spec at `docs/superpowers/specs/2026-05-18-p9-doc-debt-closure-design.md` §4.6. |

When both are installed, rule 10 should catch most ≥ 20 % alternatives upstream, leaving rule 9's Step 2 to almost always say "none — silence is the failure" in one line. **Step 1 (automatic doc ratification) is the part that does unique work on every significant-push case** — rule 10 does not close doc debt; P9 Step 2 closes it pre-push for `2slowDD/*`-style remotes, and rule 9 Step 1 closes whatever that step could not.

---

## 11 — Assumption / Confirmation Tagging Rule

A CLAUDE.md instruction that forces Claude to label every item in a plan, recommendation, proposal, design spec, or multi-item answer by the strength of its basis: **⚠️ Assumption** for anything resting on inference or unverified information (including unverified subagent summaries), **🟢 CONFIRMED** for anything backed by verifiable hard data. Every tag carries a short basis note, so the operator can see at a glance which parts of a plan are solid and which still need verification. Tags are inline per item — no separate summary block. Always-on; there is no `/d-assumption` invocation.

⚠️ **Scope boundary with §15.** This rule deliberately sets the *looser* CONFIRMED bar — a subagent's or memory's hard data can earn 🟢 provided a checkable source exists. **That bar holds for conversational tagging and is overridden at the propagation boundary by [§15 — No Second-Hand 🟢](#15--no-second-hand--verify-before-amplify-rule):** once a load-bearing claim enters a durable artifact (ledger, spec, plan, handover, memory) or gates a production action, **🟢 requires a check *you* ran, with the check cited.** *Unverified may sit in chat; it may not sit in the record.* Even in chat the looser bar is about *who* ran a check, never about whether it was real: a hollow check earns no 🟢. A remembered fact about current state is ⚠️ until re-checked; a remembered operator decision is 🟢 with the note cited. The rule also lists the one tag vocabulary the rules share — 🟢 CONFIRMED · ⚠️ Assumption · ⚠️ INHERITED · 🔴 REFUTED · 🟡 INCONCLUSIVE · no verdict.

See [`claude-rules/d-assumption.md`](claude-rules/d-assumption.md) for the full rule text and install instructions.

### Quick install

Open `~/.claude/CLAUDE.md` and add the block from `claude-rules/d-assumption.md`.

---

## 12 — Assumption Testing & Verification Discipline

A Claude Code skill + CLAUDE.md rule pairing that is the **active counterpart** to rule 11 (`d-assumption`). Where `d-assumption` *labels* claims ⚠️ Assumption / 🟢 CONFIRMED, `d-test-assumptions` *acts* on the ⚠️ labels — it drives them to a tested verdict instead of letting them ride as guesses.

**Two phases:**
- **Phase 1 — pre-lock-in assumption audit.** Before any non-trivial approach (architectural weight, or 3+ steps) is presented as "the plan", the skill inventories the load-bearing claims, quantifies the assumption load ("N of M claims are assumptions"), triages each ⚠️ Assumption, tests the testable ones (measurements: N≥2, N≥3 on divergence; deterministic lookups: N=1 with the command cited; a 🟢 resting on someone else's check is tested too; a run that never exercised the claim is no verdict), and emits a per-claim 🟢 CONFIRMED / 🔴 REFUTED / 🟡 INCONCLUSIVE verdict. A refuted load-bearing assumption repositions to the next-best approach — reposition once, then checkpoint with the operator.
- **Phase 2 — post-implementation verification reflex.** After implementing an easily-verifiable code segment, the skill quick-tests it against spec and proves the test can fail (mutation where cheap; flag/config changes through the real activation path). In line → proceed. Not in line → **PAUSE**, do not patch-and-continue, alert the operator with the mismatch and whether it warrants an architectural rethink.

On by default, with a session-level off switch (`/d-test-assumptions off` / `on`). Output is inline only — no register file.

See [`skills/d-test-assumptions/SKILL.md`](skills/d-test-assumptions/SKILL.md) for the full procedure and [`claude-rules/d-test-assumptions.md`](claude-rules/d-test-assumptions.md) for the rule text.

### Install

**Step 1 — Copy the skill file**

```bash
mkdir -p ~/.claude/skills/d-test-assumptions
cp skills/d-test-assumptions/SKILL.md ~/.claude/skills/d-test-assumptions/SKILL.md
```

On Windows (PowerShell):
```powershell
New-Item -ItemType Directory -Force -Path "$env:USERPROFILE\.claude\skills\d-test-assumptions"
Copy-Item "skills\d-test-assumptions\SKILL.md" "$env:USERPROFILE\.claude\skills\d-test-assumptions\SKILL.md"
```

**Step 2 — Add the trigger rule to your global CLAUDE.md**

Open `~/.claude/CLAUDE.md` and add the block from `claude-rules/d-test-assumptions.md`.

**Step 3 — Verify**

Start a new Claude Code session and ask Claude to recommend an approach for any non-trivial task. Before it locks the approach in, you should see the Phase 1 assumption-load summary and the assumption→test→verdict table. Pairs best with rule 11 (`d-assumption`) installed.

---

## 13 — D-Master-Ledger-Trim Rule

A CLAUDE.md instruction that keeps a project's master task-ledger (`master-tasks.md`, the file maintained by rule 4 / `d-focus-tasks`) **lean at the top** as it accretes history over weeks. The ledger is the first read for every fresh agent and is loaded into context, so an overgrown opening is a recurring context tax. The rule moves aged/superseded **opening** blocks — the chained `Last updated` history (keeping only the newest entry live), the stacked `Previous top active row` entries, and the `Archived milestone progression` section — into a companion `master-tasks-archive.md`, newest-first, **verbatim**. Reorganize, never delete; the working body (How-To-Read, Current Work Queue, registers, commit ledger) stays in the live file.

The load-bearing detail is the **mechanism**: bloated entries are often single lines too large for the Edit/Write tools, so the move is a verified scripted transform — operator OK, a timestamped backup, other sessions told to hold ledger writes, a hash check just before writing, and abort-before-write conservation asserts run on bytes. The procedure has one copy, in the `d-focus-tasks` skill ("Trim / archive mechanics"); the rule file carries the trigger and the install block. Composes with rule 4 (`d-focus-tasks` appends + status-marks in place; this rule is the periodic hygiene pass).

See [`claude-rules/d-master-ledger-trim.md`](claude-rules/d-master-ledger-trim.md) for the full rule text and install instructions.

### Quick install

Open `~/.claude/CLAUDE.md` and add the block from `claude-rules/d-master-ledger-trim.md`.

---

## 14 — Elastic Model Routing Rule

A CLAUDE.md instruction that applies to **every project**. It routes each unit of work to the **minimum-sufficient Claude model** — `frontier` for the most demanding / irreversible work (one-way doors like the data model, API contracts, and core abstractions; planning; and the artifacts that govern a cheaper fleet), `reasoner` for judgment work (complex debugging, algorithm design, architecture within an agreed design, non-trivial implementation, plan / impl reviews), and `worker` for mechanical / clear-spec work (coding from a plan, boilerplate, tests, formatting, migrations, data munging, simple edits). It never uses the smallest (Haiku-class) model and excludes non-Claude models (GPT / Codex are governed elsewhere).

**Robust to model renames:** tiers are defined as **roles**, not fixed names. The current name is resolved **live each session** by ranking the Claude models actually available (via the Agent tool's `model` options and the `claude-api` skill) — so if a model is renamed (e.g. `fable`→`mythos`) or a new one appears, routing stays correct with zero edits, and the printed name table self-heals when drift is noticed.

**How the switch happens:** a rule can set a subagent's model per dispatch (the Agent tool's `model` parameter) and, where the dispatch tool offers one, its reasoning effort (the `effort` parameter), but cannot change the main session's model or reasoning effort — only `/model` and `/effort` can. So subagents auto-size at dispatch time (effort set on the dispatch per tier — `high` for reasoner and frontier, the default for worker — or to the level a rule, a skill or the operator names; a prompt cue only where the dispatch tool has no effort parameter), and the main session gets a one-line nudge when the current task's tier exceeds the model in use. Every model / effort switch emits a one-line message.

See [`claude-rules/elastic-model-routing.md`](claude-rules/elastic-model-routing.md) for the full rule text and install instructions.

### Quick install

Open `~/.claude/CLAUDE.md` and add the block from `claude-rules/elastic-model-routing.md`.

---

## 15 — No Second-Hand 🟢 (Verify Before Amplify) Rule

A CLAUDE.md instruction that closes the gap left open by the **d-assumption** rule (§11). d-assumption tells Claude to *tag* an unverified inherited claim as ⚠️ — but nothing stops it from **repeating someone else's claim of verification as if it were its own**, and thereby writing an unchecked assertion into a ledger, spec, or handover where the next agent reads it as established fact.

**The failure it prevents — provenance laundering.** A subagent, reviewer, or prior session hands Claude a claim already stamped *"verified"* / *"code-read"* / *"🟢 CONFIRMED"*. Claude carries it into a durable artifact using **their** confidence marker. The artifact now asserts the claim on **Claude's** authority. Nobody ever ran the check.

**The rule:**

- **A 🟢 tag means *I ran the check*. Nothing else earns it.** If the basis is *"source X says they verified it"*, the honest tag is **⚠️**, with X named — even when X claims a code-read, even when X is a d-review, even when X is an earlier session. **Never upgrade ⚠️ → 🟢 on someone else's assurance.**
- **The trigger is PROPAGATION, not disagreement.** Before a load-bearing claim enters a durable/shared artifact, it must be either 🟢 **with the check cited** (command / file:line / re-derivation), or explicitly marked **⚠️ INHERITED — from `<source>`, NOT independently verified**. **Unverified may sit in chat; it may not sit in the record.**
- **Cheap-check-first:** if the check is ≤ 1 command, just run it — don't deliberate.
- **Scale to blast radius:** chat → ⚠️ suffices. Durable artifact → 🟢 + citation, or an explicit INHERITED marker. **Gates a production action (flag flip, push, deploy, customer-facing output) → 🟢 only, no exceptions.**
- **Plausibility is a trigger to check, not a licence to skip.** A claim that sounds *wrong* gets checked automatically; **the one that sounds right is the one that slips through.** That is the mechanism.
- **A check you ran can still be hollow — 🟢 needs a check that could have come out the other way.** Incomplete sweeps (capped or punctuated greps, "0 of X" without the other buckets), unequal comparisons, the wrong tree, runs that never exercised the claim, and checks that cannot tell the rival explanation apart earn nothing. A peer session's message counts as an inherited claim.

**What it is NOT:** not "distrust reviewers" (it is agnostic to whether you end up agreeing — in the session that produced it, an external d-review's five Critical findings were all verified and all held), and not "re-verify everything" (it fires only on **load-bearing claims crossing into the record**).

**Sibling discipline, deliberately named so the two are not conflated:** state the **unit** of every statistic next to it, and **re-state it at the point of use**. That guards a different failure — own-work denominator errors — which a rule against over-agreeing would not catch.

See [`claude-rules/verify-before-amplify.md`](claude-rules/verify-before-amplify.md) for the full rule text, the worked incident, and install instructions.

### Quick install

Open `~/.claude/CLAUDE.md` and add the block from `claude-rules/verify-before-amplify.md`.

---

## 16 — Graded Decision Rubric (never hand over an open question)

A CLAUDE.md instruction for the moment Claude is about to ask *"how should I proceed?"*. On a complex choice, that question hands you work Claude was better placed to do — it has the code, the ledger, the failure metrics and the measurements in front of it, and you do not. This rule makes Claude **do the ranking first and lead with the answer**, so you ratify or override a worked recommendation instead of reconstructing the analysis yourself.

It does **not** make Claude autonomous. It still asks. It just never asks empty-handed.

**The failure it prevents — outsourcing the prioritisation.** Claude measures something, sees two or three ways forward, and converts that into an open offer: *"want me to look into X?"*, *"say the word and I'll check Y"*. Each is individually polite and collectively a tax — you end up holding several undecided threads and ranking them from a position with less information than Claude had.

**When it fires — both conditions together:** ≥ 2 defensible approaches exist, **and** picking wrong costs rework, touches shipped behaviour, or is awkward to reverse. One obvious way, a trivially reversible pick, or a naming/formatting choice → Claude just acts. A graded table on a variable name is noise, and noise is how a rule gets ignored.

**Before ranking — the end-goal block.** The recommendation opens by naming the project's end goals (usually more than one: deliver, and stay safe) and, per option, whether it delivers more, the same or less than today on a case Claude checked. An option that delivers less on any input is 🔴 on the goal and never the recommendation — also when it is the "safe" one. If every safe option is 🔴, Claude says "the current design cannot meet the goal" and names the next design to test. A fit that was not measured is ⚠️, with the measurement and the gate named. The block and the grades are shown on every complex decision, also when Claude only agrees with someone else's recommendation.

**Find the way that gets both.** With safety ranked first, "do nothing" wins or ties every decision, and the sum of many defensible decisions is a product that does nothing. So safety and security are a **gate** (a stated bar, pass or fail, no credit above it) and delivery is the **score** among the options that pass. Both sides get a checked number before a choice. Before any keep, refusal or "not supported" is proposed, Claude works through a ladder and shows it: measure whether the obstacle occurs, shrink the keep to the smallest unit in doubt, get more proof, ship guarded, split the cases. A narrowing that survives the ladder is recorded as a debt with its cost and its exit test. The floor is the bare minimum, never a declared number: every keep is one the ladder could not avoid, and on the same inputs a change that keeps more is a regression. Every question holds at least one option that aims at every goal.

**The rubric — five criteria, strictly ranked.** Each only decides the call when everything above it is level:

1. **F-\* impact, in two steps** — the safety and security gate first (pass or fail); then, among the options that pass, the other failure metrics by the project's **F-priority order**, naming the metric and direction.
2. **Goal alignment** — the ledger's active row / stated end goal. No ledger → the project's stated goal (README / spec / task framing), and Claude says which it used.
3. **New problems introduced** — new failure surface, new call sites, clashes with existing functionality or the goal, each sized (what breaks, how likely, which test catches it). New code is a cost to test, not a veto.
4. **Reuse** — is something already doing this, and can it be reused **without breaking its other callers**? Requires a grep, not a recollection.
5. **Simplicity** — tiebreak **only**, when 1–4 are level. It never overrides a criterion above it.

**Output:** a recommendation carrying 🟢 / 🔴 / 🟡 per criterion with a one-line basis each, and **the criterion that decided it** named — that last part is what lets you overrule Claude intelligently.

⚠️ **Scope boundary with the ask-plainly discipline.** This rule governs *what the question looks like*, never *whether it is asked*. Every operator-owned decision — customer-visible output, billing or credit accounting, policy, anything irreversible, anything moving F-DEG — is still asked explicitly with a plain-language explanation first. The rubric supplies the recommendation inside that question and is **never permission to skip it**. 🔴 *"The rubric was unambiguous, so I proceeded"* is precisely the abuse this clause blocks: a rubric result is an argument, not an authorisation.

**Composes with §15 (verify-before-amplify):** the grades are load-bearing claims, so a 🟢 on *reuse* means Claude ran the grep and a 🟢 on *goal alignment* means it read the ledger row. Unchecked reasoning is ⚠️, never 🟢 — otherwise the grades are decoration.

**The tell it was skipped:** a message ending in *"want me to…?"* / *"say the word"* / *"if you'd like, I can…"* with no recommendation attached — or a *"(Recommended)"* label on a question option standing in for the grades. The grades go in the message; the question tool only collects the answer.

See [`claude-rules/graded-decision-rubric.md`](claude-rules/graded-decision-rubric.md) for the full rule text, a worked example, and install instructions.

### Quick install

Open `~/.claude/CLAUDE.md` and add the block from `claude-rules/graded-decision-rubric.md`.

---

## 17 — Railway-speed Skill

A Claude Code skill for a worker that runs on Railway's shared hosts, where CPU speed differs ×2–3 between deployments and degrades within one. `/d-railway-speed` benches the live container over `railway ssh` (a fixed single-thread loop, min of 3, plus the box's load and CPU model), appends the sample to a machine record and a human log table, and replies with one fixed line plus the verdict rule. The verdict is relative — FAST means at most 2 % above the median of the per-deployment best scores (one host's own noise) once four deployments are sampled, CALIBRATING before that — because "slow" is only known once the data is in.

`/d-railway-speed gate` is the remedy: under the operator's explicit standing authorization it waits for any in-flight job to finish, then redeploys the same build and benches again until a FAST box is landed, up to a configured number of tries (default 5), reporting which attempt satisfied. It cannot return to an earlier box, so it stops at the first FAST host; if none satisfies, it stays on the last one and prints the retry due time.

**What it does NOT do:** change code or any variable, redeploy outside the gate, or treat a slow bench as a code regression (that still needs a local interleaved A/B).

### Install

**Step 1 — Copy the skill files**

```bash
mkdir -p ~/.claude/skills/d-railway-speed/scripts
cp skills/d-railway-speed/SKILL.md ~/.claude/skills/d-railway-speed/SKILL.md
cp skills/d-railway-speed/scripts/*.mjs skills/d-railway-speed/scripts/*.js ~/.claude/skills/d-railway-speed/scripts/
cp skills/d-railway-speed/scripts/config.example.json ~/.claude/skills/d-railway-speed/scripts/config.json
```

On Windows (PowerShell):
```powershell
New-Item -ItemType Directory -Force -Path "$env:USERPROFILE\.claude\skills\d-railway-speed\scripts"
Copy-Item "skills\d-railway-speed\SKILL.md" "$env:USERPROFILE\.claude\skills\d-railway-speed\SKILL.md"
Copy-Item "skills\d-railway-speed\scripts\*.mjs","skills\d-railway-speed\scripts\*.js" "$env:USERPROFILE\.claude\skills\d-railway-speed\scripts\"
Copy-Item "skills\d-railway-speed\scripts\config.example.json" "$env:USERPROFILE\.claude\skills\d-railway-speed\scripts\config.json"
```

**Step 2 — Configure**

Edit `~/.claude/skills/d-railway-speed/scripts/config.json`: the directory your Railway project is linked in (`railway logs` only works there), the service name, and where the sample record and the human log should live. Needs Node ≥ 18 and a logged-in Railway CLI with `railway ssh` available for the service. `config.json` is machine-local and git-ignored in this repo.

**Step 3 — Verify**

Start a new Claude Code session and say *"/d-railway-speed"*. Claude should run the bench and reply with a single `host bench — …` line followed by the verdict rule. Do not run the gate until you have granted it explicitly — it redeploys production.

---

## 18 — Show-host Skill

The read-out companion of `d-railway-speed`: `/d-show-host` runs the same 10-second bench and answers with one table — deployment, build, CPU model and cores, 1-minute load (quiet / busy / crowded), CPU-loop speed, verdict — followed by the last three samples so a drift within the deployment is visible. No gate, no cadence rules, no redeploys. Requires `d-railway-speed` installed and configured.

### Install

```bash
mkdir -p ~/.claude/skills/d-show-host
cp skills/d-show-host/SKILL.md ~/.claude/skills/d-show-host/SKILL.md
```

On Windows (PowerShell):
```powershell
New-Item -ItemType Directory -Force -Path "$env:USERPROFILE\.claude\skills\d-show-host"
Copy-Item "skills\d-show-host\SKILL.md" "$env:USERPROFILE\.claude\skills\d-show-host\SKILL.md"
```

Verify: in a new session say *"/d-show-host"*; Claude should reply with the table and nothing before it.

---

## 19 — Railway Host Speed Rule

A CLAUDE.md instruction that pairs with the two skills above: bench the worker's host after every deployment and once every 24 h, flag a slow host in the first line of any scan read that shows one, and pre-authorize exactly one remedy — same-build redeploys through `/d-railway-speed gate`, max 8 tries per run — while every other Railway write stays confirm-gated. The verdict is relative ("better half of the deployments seen so far"), because "slow" is only known from data.

See [`claude-rules/railway-host-speed.md`](claude-rules/railway-host-speed.md) for the full rule text and install block.

### Quick install

Install `skills/d-railway-speed` and `skills/d-show-host`, then open `~/.claude/CLAUDE.md` and add the block from `claude-rules/railway-host-speed.md`.

---

## 20 — Test Scope by Blast Radius Rule

`claude-rules/test-scope-by-blast-radius.md` — installed as **P20** in `~/.claude/CLAUDE.md`, for **every** project.

**The failure it prevents (both directions).** Over-running: 2026-11-09, three record-only telemetry ints on one row, and the executor started all 50 in-band Chromium integration suites (60–120 min, output buffered) when a one-line grep showed exactly 9 could observe the row — stopped at 35 min on the operator's question. Under-running: the standing ⚠️4 lesson — return-shape / decision changes verified on "touched files" lists went red in suites nobody listed. Same root: scope chosen by habit instead of by reach.

**The rule in one breath.** Classify the change **before the first run**: **A** leaf/additive (record-only telemetry, opt-in keys, docs, test-only) · **B** shape (return object, schema) · **C** decision/behaviour · **D** shared infrastructure (config, flag, env, build, harness). **Fast tier** (parallel unit, minutes): the computed **related set** for A/B/C (import graph ∪ file-name grep ∪ child-process tests ∪ guards; amended 2026-11-13), full for D and once before the release commit. **Slow tiers** (in-band integration / browser / container): D full; **A/B/C the DERIVED SET** — tests referencing the changed symbols / event or field names / paths, plus goldens holding the event (bare-token grep first) and their loaders, plus any generic row sweep — cited with commands and counts. A set you cannot derive ⇒ full; a code change that selects 0 tests ⇒ full, plus a coverage follow-up. Long runs: classified 🔇 solo / 🔀 shared first, one heavy job per session, `--forceExit` inside `timeout`, log file, JSON artifact, follow-ups chained on the artifact, ETA from measured per-suite times; container tiers mirror the same scope. **Every agent, before every test run**, prints a one-line `[P20 — class … · fast: … · slow: … · selector: …]` stamp; an optional hook (`hooks/p20-test-scope-reminder.mjs`) reminds subagents too.

**Composes with the ⚠️4 lesson** (shape and decision changes verified on a hand-written list went red in suites nobody listed): since 2026-11-13 it is met by the computed related set (an exact-shape pin imports what it pins, so the import graph selects it), with the full fast tier once before release; a hand-written list is still never the set.

See [`claude-rules/test-scope-by-blast-radius.md`](claude-rules/test-scope-by-blast-radius.md) for the full rule text, the worked 9-of-50 derivation, and install instructions.

### Quick install

Open `~/.claude/CLAUDE.md` and add the block from `claude-rules/test-scope-by-blast-radius.md`.

---
## 21 — Prime Orchestrator (skill + rule + hooks)

`skills/prime` (`/prime`), `claude-rules/prime-orchestrator.md` and the optional `hooks/prime-session-title.mjs` — for people who run several Claude Code sessions on one machine.

**The failure it prevents.** With several sessions, every hello and every heavy-run notice goes to every other session, nobody owns the machine schedule, and the operator carries review blocks and questions between tabs by hand.

**How it works.** The operator opens a session and types `/prime`. That session becomes the main orchestrator: the other sessions say hello to it only, ask it for a slot before any heavy run (`SLOT?` → `SLOT GO` / `SLOT WAIT`), send it anything whose owner they do not know, and send it a finished spec (`REVIEW?`). Prime starts one reviewer agent per spec with the `d-review` skill, keeps it across the spec's revisions, and loops with the author until the verdict is green. There is only ever one prime: a second `/prime` stands down. The agents prime starts, reviewers included, run on the second-tier model at high effort by default; prime steps up to the frontier model (or to extra-high effort, in extraordinary cases) only when it judges the work needs it, and says so each time. Prime may also follow, on its own, a minor read-only avenue the sessions missed; anything major goes to the operator with a recommendation. When a session stops for the operator, even at a question dialog that can send nothing, prime notices it (a hook wakes it the moment a dialog opens), reads the question, checks the session's recommendation and says at a glance whether it agrees — 🟢 agree, 🟡 agree with conditions, 🔴 disagree — with a paste-ready answer under every 🟡 and 🔴 for a session that is stopped at a dialog. On a heavy decision every verdict, a plain agree included, shows its end-goal lines and grades. Each item for the operator carries a coloured banner that names the session's tab; each paste-ready answer has its own banner and a second line `For tab: …`, so a block pasted into the wrong tab is noticed. The answer opens by saying it is prime's suggestion and asks the session to tell prime what it disagrees with; prime and the session then work out any disagreement between them, as in the review loop, and only a change to the operator's chosen option goes back to the operator. Its board is backed up and pruned so it stays small. A cross-project finding from its own reviewer or exploration is filed by the session whose work it came from; prime writes that one ledger row itself only when no such session is live. It keeps a board file so a resumed prime recovers, and shows the operator one list of which tab is waiting for them.

**What prime decides for the operator.** A decision a session would stop for goes to prime first (`DECIDE?`, with no question dialog). Prime checks the evidence itself; when it is positive of the answer it replies `DECIDED` — with conditions where it has some — or `COUNTER`, and works a disagreement out with the session. Each such decision is one line under "Decided for you" in prime's next message, and the operator overrules any of them with `reopen D<n>`. What prime sends on, the operator answers in prime's tab, and prime passes the answer to the session.

**Where it stops.** Prime is the boss of the other agents only. It never gives or passes on a YES (push, merge, deploy, hosted-service write), never approves a solo run of 3 h or more, and never starts work the operator did not ask for. A reserved list stays the operator's however sure prime is: every YES-gated action, anything live (what a real customer sees, pays or gets today), a project's direction (any narrowing of what the product delivers included, except a small keep: one inside a design the operator already approved, with the ladder shown, a counted cost of zero on the stored scans, and filed as a debt), sensitive matters, and a decision that replaces something the operator ruled explicitly. Its directions bind only on a fixed list of subjects; the rule hangs that on the session name `prime`, which only the operator can set.

See [`claude-rules/prime-orchestrator.md`](claude-rules/prime-orchestrator.md) for the rule block, notes and install steps, and [`skills/prime/SKILL.md`](skills/prime/SKILL.md) for prime's own procedure.

### Install

1. Copy `skills/prime/` to `~/.claude/skills/prime/`.
2. Paste the block from `claude-rules/prime-orchestrator.md` into `~/.claude/CLAUDE.md`, and amend the coordination rules it changes (its install step 5).
3. Optional: copy `hooks/prime-session-title.mjs` to `~/.claude/hooks/` and add it to `UserPromptSubmit` in `~/.claude/settings.json`. Without it, type `/rename prime` once after `/prime`.
4. Recommended: copy `hooks/prime-waiting-signal.mjs` to `~/.claude/hooks/` and add it to `PermissionRequest` and `Notification` (matcher `elicitation_dialog|elicitation_url_dialog`); the rule file shows the JSON. Prime is then woken the moment a session stops for the operator.

---
## 22 — Plan Execution Mode Rule

`claude-rules/plan-execution-mode.md` — for anyone whose plan-writing skill ends by asking which execution approach to use.

**The failure it prevents.** A reviewed spec, a finished plan, and a session waiting for a one-word answer the agent has already recommended in the same message.

**The rule in one breath.** Never ask; choose. Subagent-driven when the tasks are mostly independent and either a mistake would be costly or there are four or more tasks; native when the tasks are tightly coupled, or the plan is small and low-stakes, or no subagent can be dispatched; borderline goes to subagent-driven. Print `[exec mode — … — <reason>]` and begin. A plan written from a spec that cleared external review starts at once; any other plan keeps the usual check-in, which states the chosen mode. Pushes, deploys, heavy runs and operator-owned decisions are asked exactly as before.

### Quick install

Open `~/.claude/CLAUDE.md` and add the block from `claude-rules/plan-execution-mode.md`.

---
## 23 — Make-intro Skill

`/d-make-intro` turns "explain how this project works" into a short narrated MP4: one map of the system, and a camera that follows one thing through it. The choices that make a series look like a series are fixed in the scripts (voice, speaking speed, loudness, colours, fonts, camera feel, 1080p at 60 fps, a switchable subtitle track), so a video made for another project next month still matches the first one. Per project you write two files: the spoken lines (`script.json`) and the scene (`scene.js`).

What the tool does for you:

- **Voice:** an open speech model (Kokoro) runs locally. The script is not sent to any speech service.
- **Timing:** a local speech recogniser times every word, so the picture is tied to the words, and the finished file is transcribed again to check the narration.
- **Picture checks:** labels cut off by the frame edge, labels covering each other, text too small on the closing map, the travelling ticket leaving the frame, and scenes that never finish drawing are reported before you render.
- **Privacy check:** every video is treated as public. The tool reads every text in every frame, the narration, the subtitles, the title and the file name, and refuses to render while it finds an e-mail address, a key, a local path, an internal address, the name of one of your private GitHub repositories, or a name on your own private list (`~/.cache/d-make-intro/private-terms.txt`). Any other name that looks like code or a host needs a stated reason in `script.json`: the public page that shows it (the tool opens the page and looks), or that it is made up. A codename the tool was never told about still needs human eyes, so `stills` prints every text for you to read.

`skills/d-make-intro/example/` holds the reference video's sources and a contact sheet (`look.jpg`).

**Needs:** Python (tested with 3.14 on Windows), FFmpeg on the PATH, and about 1.6 GB of disk. For the list of private repository names it uses the GitHub CLI (`gh`, logged in); without it, write the names to the private list yourself. The one-time `setup` downloads the voice model, a small recogniser, two open fonts and a headless Chromium; the model and font files are checked against fixed checksums.

### Install

```bash
mkdir -p ~/.claude/skills
cp -r skills/d-make-intro ~/.claude/skills/
python ~/.claude/skills/d-make-intro/scripts/intro.py setup
```

On Windows (PowerShell):
```powershell
New-Item -ItemType Directory -Force -Path "$env:USERPROFILE\.claude\skills"
Copy-Item -Recurse -Force "skills\d-make-intro" "$env:USERPROFILE\.claude\skills\"
python "$env:USERPROFILE\.claude\skills\d-make-intro\scripts\intro.py" setup
```

Verify: in a new session say *"/d-make-intro explain how this project works"*; Claude should write the five lines, show you stills, and hand over an MP4 with a table of what is said and shown when.

---
## 24 — Rubric Gate (hooks)

`hooks/rubric-gate.mjs`, `hooks/rubric-gate/` and `hooks/goal-card.mjs` make the [graded decision rubric](#16--graded-decision-rubric-never-hand-over-an-open-question) hold without anybody asking for it.

**The failure it prevents.** The rubric was loaded in every session and still not applied. Better designs came up only when the operator asked. More rule text did not change that.

**What it does.**

- **Goal cards.** One short private file per project: the end goals, the safety bar, what counts as a failure. Every session and every subagent starts with it.
- **A second look.** A small model call finds the few texts that hold a real decision. A second model then gets the goals, a neutral brief that does not say what the author picked, and read-only access to the project's files. What it finds that the author's text does not have comes back in at most six points.
- **No waiting where it can be avoided.** Only a question to another session or a question dialog waits for its look, at most four minutes. Chat text and reports get a note later. Nothing is held back twice in a row, and every failure lets the text out.
- **You see what it found.** A note of the gate reaches only the session. So it asks the author for a block in the chat: every finding in plain words, what was done with it (adopted, to be tested, not taken, called wrong), and whether the choice changed. A question to another session carries the same block, so that the session that asks you can show it too.
- **A look before the text goes out.** Chat text can only be looked at once it is on screen, so its findings arrive after it was read. Whoever writes a question for somebody else can bring the draft first: `node ~/.claude/hooks/rubric-gate/look.mjs <file with the draft> --for "<session name>"`. It prints the findings, or one line that says why there are none, and ends by itself within four minutes (`--hold <seconds>` for a text nobody is waiting for); a look that takes longer lets the draft out marked and follows as a note. `skills/prime` does this for every item it puts before the operator, one look per item, so the gate's table stands inside the item.
- **A question to you is looked at again.** A closing text that asks the operator about a matter the gate has seen before gets its own look (`recheck_decide`), unless it carries the answer line of a look on that text. A result from the days of record that nobody was shown does not count as a look.
- **One line a day** says how many texts with a decision there were, how many were complete, what became of the findings and what the looks used of the week, or that the gate is not working.

**What it does not do.** The form check shows that the parts are there, not that the thinking is good. The second look finds facts, missing conditions and gaps more often than new designs. In the study behind it, 19 stored decisions, it would have changed the choice in 7; a repeat gave the same rate but not the same seven.

**Rights.** The second model has `Read`, `Grep` and `Glob`, only in the folders you list, with key and licence files refused by pattern. Whatever looks like a key in its answer is cut out before the answer is stored or shown. The hook only denies, blocks or adds a note; it never answers a permission question with yes.

**What it uses.** One look takes about two minutes and about half a million tokens. One rule stops it: a day that is over and of whose total use the gate's own calls were 10 % or more (`stop_share`). Then it makes no further call, tells you with your next prompt, and stays off until you have looked at it (`node ~/.claude/hooks/rubric-gate/scorecard.mjs go-on`). Nothing stops it in the middle of a day: right after a start one check can be half of very little.

`share.mjs` counts the share in the background, from the usage fields of your transcripts: with the first prompt after 19:00 for the time being, and with the first prompt of the next working day for good. Every kind of token is weighed by its list price; on a subscription nobody pays it. Set `week_percent_usd` to the amount that makes up 1 % of your weekly limit, and the daily line also speaks in percent of the week.

### Install

Private files first, in a folder of your own (never in a public repo):

| File | Content |
|---|---|
| `config.json` | `{"challenge":"record","live_classes":["narrows","asks"],"recheck_decide":"on","sample_rest":15,"stop_share":10,"check":"record","card":"on","scorecard":"on"}` |
| `index.json` | per project: `{"SHOP": {"docs": ["/work/shop/docs"], "code": [{"repo": "shop", "sub": "src", "trees": ["/work/shop*"]}]}}` |
| `goal-cards/SHOP.md` | `<!-- match: ^SHOP\b -->` (a pattern on the session's name), `<!-- line: … -->`, then the card, at most 1 200 characters |
| `subagent-line-A.txt`, `subagent-line-B.txt` | the line for subagents, long or short; `--line` picks one |

```bash
node hooks/rubric-gate/install.mjs check   --private <folder> --line A --no-rules   # prints every change, writes nothing
node hooks/rubric-gate/install.mjs install --private <folder> --line A --no-rules
node hooks/rubric-gate/install.mjs undo                                             # takes everything out again
```

Without `--no-rules` it also edits sentences of the `CLAUDE.md` these rules come from, and stops if they are not there.

It starts in **record** mode: looks run and are counted, nobody is told anything. Read the numbers first (`node ~/.claude/hooks/rubric-gate/scorecard.mjs`, and `sample.mjs <kind>` for an independent count), then set `challenge` to `attach` or `check` to `send-back`. `"gate": "off"` stops every model call in every running session within a few seconds, also one that is running.

**Quiet windows.** `quiet.mjs set 14:00 15:30 "<run>"` stops all model calls while you time something, `done` starts what was put off.

Tests: `node --test "tests/rubric-gate/*.test.mjs"` (no model call).

---

## Updating the WP compliance skill

When you encounter a new WordPress security issue during a coding session, tell Claude:

> "Add this to the compliance skill: [describe the issue]"

Claude will append a new numbered rule under the correct category, update the checklists if needed, and note the date it was added.

The skill file at `~/.claude/skills/wp-compliance/SKILL.md` is your local source of truth. Pull this repo and re-copy the skill file whenever you want to sync updates.

---

## Changelog

See [`CHANGELOG.md`](CHANGELOG.md) for a version history.

---

## License

MIT
